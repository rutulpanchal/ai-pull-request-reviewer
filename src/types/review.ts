export type ReviewSeverity = "critical" | "warning" | "info" | "suggestion";

export type ReviewCategory = "bug" | "security" | "improvement" | "style";

export interface ReviewFinding {
  category: ReviewCategory;
  severity: ReviewSeverity;
  file: string;
  line?: number;
  endLine?: number;
  title: string;
  description: string;
  suggestion?: string;
}

export interface PullRequestReview {
  summary: string;
  overallAssessment: "approve" | "request_changes" | "comment";
  findings: ReviewFinding[];
  highlights: string[];
  risks: string[];
}

export interface FileDiff {
  filename: string;
  status: "added" | "modified" | "removed" | "renamed";
  patch?: string;
  additions: number;
  deletions: number;
}

export interface PullRequestContext {
  owner: string;
  repo: string;
  pullNumber: number;
  title: string;
  body: string | null;
  author: string;
  baseBranch: string;
  headBranch: string;
  files: FileDiff[];
}

export interface InlineComment {
  path: string;
  line: number;
  body: string;
}

export interface GitHubReviewPayload {
  body: string;
  event: "APPROVE" | "REQUEST_CHANGES" | "COMMENT";
  comments: InlineComment[];
}
