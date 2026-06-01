import type { FileDiff, PullRequestContext } from "../types/review.js";
import { config } from "../config.js";

const SKIP_EXTENSIONS = new Set([
  ".lock",
  ".min.js",
  ".min.css",
  ".map",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".pdf",
  ".zip",
  ".tar",
  ".gz",
]);

const SKIP_PATTERNS = [
  /^node_modules\//,
  /^dist\//,
  /^build\//,
  /^\.next\//,
  /^vendor\//,
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
];

export function shouldReviewFile(filename: string): boolean {
  const ext = filename.slice(filename.lastIndexOf("."));
  if (SKIP_EXTENSIONS.has(ext)) return false;
  return !SKIP_PATTERNS.some((pattern) => pattern.test(filename));
}

export function truncatePatch(patch: string, maxLines: number): string {
  const lines = patch.split("\n");
  if (lines.length <= maxLines) return patch;
  const truncated = lines.slice(0, maxLines).join("\n");
  return `${truncated}\n... (truncated, ${lines.length - maxLines} more lines)`;
}

export function buildPullRequestContext(
  pr: {
    title: string;
    body: string | null;
    user: { login: string };
    base: { ref: string };
    head: { ref: string };
  },
  owner: string,
  repo: string,
  pullNumber: number,
  rawFiles: Array<{
    filename: string;
    status: string;
    patch?: string;
    additions: number;
    deletions: number;
  }>
): PullRequestContext {
  const reviewableFiles: FileDiff[] = rawFiles
    .filter((f) => shouldReviewFile(f.filename))
    .slice(0, config.review.maxFiles)
    .map((f) => ({
      filename: f.filename,
      status: f.status as FileDiff["status"],
      patch: f.patch ? truncatePatch(f.patch, config.review.maxDiffLines) : undefined,
      additions: f.additions,
      deletions: f.deletions,
    }));

  return {
    owner,
    repo,
    pullNumber,
    title: pr.title,
    body: pr.body,
    author: pr.user.login,
    baseBranch: pr.base.ref,
    headBranch: pr.head.ref,
    files: reviewableFiles,
  };
}

export function formatDiffForDisplay(files: FileDiff[]): string {
  return files
    .map((f) => {
      const stats = `+${f.additions}/-${f.deletions}`;
      return `- \`${f.filename}\` (${f.status}, ${stats})`;
    })
    .join("\n");
}
