import { Webhooks } from "@octokit/webhooks";
import express from "express";
import SmeeClient from "smee-client";
import { config, isConfigured, validateConfig } from "./config.js";
import {
  reviewPullRequest,
  shouldReviewAction,
} from "./handlers/pullRequestHandler.js";

function getAccountName(account: { login?: string; name?: string | null } | null | undefined): string {
  if (!account) return "unknown";
  return "login" in account && account.login ? account.login : account.name ?? "unknown";
}

export function createApp(): express.Application {
  const app = express();

  const webhooks = new Webhooks({
    secret: config.github.webhookSecret,
  });

  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody: Buffer }).rawBody = buf;
      },
    })
  );

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      configured: isConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/api/github/webhooks", async (req, res) => {
    const signature = req.headers["x-hub-signature-256"] as string;
    const event = req.headers["x-github-event"] as string;
    const rawBody = (req as express.Request & { rawBody: Buffer }).rawBody;

    if (!signature || !event) {
      res.status(400).send("Missing GitHub headers");
      return;
    }

    try {
      await webhooks.verifyAndReceive({
        id: req.headers["x-github-delivery"] as string,
        name: event as Parameters<typeof webhooks.verifyAndReceive>[0]["name"],
        signature,
        payload: rawBody.toString(),
      });
      res.status(200).send("OK");
    } catch (error) {
      console.error("[webhook] Verification failed:", error);
      res.status(401).send("Webhook verification failed");
    }
  });

  webhooks.on("pull_request.opened", handlePullRequest);
  webhooks.on("pull_request.synchronize", handlePullRequest);
  webhooks.on("pull_request.reopened", handlePullRequest);

  webhooks.on("issue_comment.created", async ({ payload }) => {
    const comment = payload.comment.body.toLowerCase();
    if (!comment.includes("@ai-reviewer") && !comment.includes("/review")) {
      return;
    }

    const issue = payload.issue;
    if (!issue.pull_request) return;

    const installationId = payload.installation?.id;
    if (!installationId) return;

    const [owner, repo] = payload.repository.full_name.split("/");

    console.log(`[webhook] Manual review requested on ${owner}/${repo}#${issue.number}`);

    try {
      await reviewPullRequest({
        installationId,
        owner,
        repo,
        pullNumber: issue.number,
      });
    } catch (error) {
      console.error("[webhook] Manual review failed:", error);
    }
  });

  webhooks.on("installation.created", ({ payload }) => {
    console.log(
      `[webhook] App installed on ${getAccountName(payload.installation.account)} (id: ${payload.installation.id})`
    );
  });

  webhooks.on("installation.deleted", ({ payload }) => {
    console.log(
      `[webhook] App uninstalled from ${getAccountName(payload.installation.account)}`
    );
  });

  return app;
}

async function handlePullRequest({ payload }: { payload: WebhookPullRequestPayload }) {
  const action = payload.action;
  if (!shouldReviewAction(action)) return;

  const installationId = payload.installation?.id;
  if (!installationId) {
    console.warn("[webhook] No installation ID in payload, skipping");
    return;
  }

  const pr = payload.pull_request;
  const [owner, repo] = payload.repository.full_name.split("/");

  if (pr.draft && action === "opened") {
    console.log(`[webhook] Skipping draft PR ${owner}/${repo}#${pr.number}`);
    return;
  }

  console.log(`[webhook] PR ${action}: ${owner}/${repo}#${pr.number}`);

  try {
    await reviewPullRequest({
      installationId,
      owner,
      repo,
      pullNumber: pr.number,
    });
  } catch (error) {
    console.error(`[webhook] Review failed for ${owner}/${repo}#${pr.number}:`, error);
  }
}

interface WebhookPullRequestPayload {
  action: string;
  pull_request: {
    number: number;
    draft?: boolean;
  };
  repository: { full_name: string };
  installation?: { id: number };
}

async function startWebhookProxy(targetUrl: string, sourceUrl: string): Promise<void> {
  const smee = new SmeeClient({
    source: sourceUrl,
    target: targetUrl,
    logger: { info: console.log, error: console.error },
  });

  await smee.start();
  console.log(`[proxy] Forwarding ${sourceUrl} → ${targetUrl}`);
}

export async function startServer(): Promise<void> {
  if (!isConfigured()) {
    console.warn(
      "[startup] Not all required env vars are set. Copy .env.example to .env and fill in values."
    );
    console.warn("[startup] Server will start but reviews will fail until configured.");
  } else {
    validateConfig();
  }

  const app = createApp();
  const port = config.server.port;
  const serverUrl = `http://localhost:${port}/api/github/webhooks`;

  app.listen(port, () => {
    console.log(`[server] AI Pull Request Reviewer listening on port ${port}`);
    console.log(`[server] Webhook URL: ${serverUrl}`);
    console.log(`[server] Health check: http://localhost:${port}/health`);
  });

  if (config.server.webhookProxyUrl) {
    await startWebhookProxy(serverUrl, config.server.webhookProxyUrl);
  }
}

startServer().catch((error) => {
  console.error("[startup] Fatal error:", error);
  process.exit(1);
});
