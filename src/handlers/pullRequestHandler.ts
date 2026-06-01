import { config } from "../config.js";
import { AIReviewer } from "../services/aiReviewer.js";
import { buildPullRequestContext } from "../services/diffParser.js";
import {
  createInstallationOctokit,
  fetchPullRequest,
  fetchPullRequestFiles,
  postIssueComment,
  submitPullRequestReview,
} from "../services/githubClient.js";
import { buildGitHubReview, formatSummaryComment } from "../services/reviewPoster.js";

export interface ReviewJob {
  installationId: number;
  owner: string;
  repo: string;
  pullNumber: number;
}

export async function reviewPullRequest(job: ReviewJob): Promise<void> {
  const { installationId, owner, repo, pullNumber } = job;

  console.log(`[review] Starting review for ${owner}/${repo}#${pullNumber}`);

  const octokit = await createInstallationOctokit(installationId);

  const [pr, files] = await Promise.all([
    fetchPullRequest(octokit, owner, repo, pullNumber),
    fetchPullRequestFiles(octokit, owner, repo, pullNumber),
  ]);

  const context = buildPullRequestContext(pr, owner, repo, pullNumber, files);

  console.log(
    `[review] Analyzing ${context.files.length} files (${files.length} total changed)`
  );

  const reviewer = new AIReviewer();
  const review = await reviewer.reviewPullRequest(context);

  const githubReview = buildGitHubReview(review);

  await submitPullRequestReview(
    octokit,
    owner,
    repo,
    pullNumber,
    githubReview.body,
    githubReview.event,
    githubReview.comments
  );

  console.log(
    `[review] Posted review for ${owner}/${repo}#${pullNumber} ` +
      `(${review.findings.length} findings, ${githubReview.comments.length} inline comments)`
  );
}

export async function postSummaryOnly(job: ReviewJob): Promise<void> {
  const { installationId, owner, repo, pullNumber } = job;

  const octokit = await createInstallationOctokit(installationId);

  const [pr, files] = await Promise.all([
    fetchPullRequest(octokit, owner, repo, pullNumber),
    fetchPullRequestFiles(octokit, owner, repo, pullNumber),
  ]);

  const context = buildPullRequestContext(pr, owner, repo, pullNumber, files);
  const reviewer = new AIReviewer();
  const review = await reviewer.reviewPullRequest(context);

  await postIssueComment(
    octokit,
    owner,
    repo,
    pullNumber,
    formatSummaryComment(review)
  );
}

export function shouldReviewAction(action: string): boolean {
  if (action === "opened" && config.review.reviewOnOpen) return true;
  if (action === "synchronize" && config.review.reviewOnSync) return true;
  if (action === "reopened") return true;
  return false;
}
