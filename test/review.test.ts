import { describe, it, expect } from "vitest";
import { shouldReviewFile, truncatePatch } from "../src/services/diffParser.js";
import { formatReviewBody, buildGitHubReview } from "../src/services/reviewPoster.js";
import type { PullRequestReview } from "../src/types/review.js";

describe("diffParser", () => {
  describe("shouldReviewFile", () => {
    it("skips lock files", () => {
      expect(shouldReviewFile("package-lock.json")).toBe(false);
      expect(shouldReviewFile("yarn.lock")).toBe(false);
    });

    it("skips binary and asset files", () => {
      expect(shouldReviewFile("logo.png")).toBe(false);
      expect(shouldReviewFile("font.woff2")).toBe(false);
    });

    it("skips node_modules", () => {
      expect(shouldReviewFile("node_modules/lodash/index.js")).toBe(false);
    });

    it("allows source code files", () => {
      expect(shouldReviewFile("src/index.ts")).toBe(true);
      expect(shouldReviewFile("lib/utils.py")).toBe(true);
      expect(shouldReviewFile("README.md")).toBe(true);
    });
  });

  describe("truncatePatch", () => {
    it("returns patch unchanged when under limit", () => {
      const patch = "line1\nline2\nline3";
      expect(truncatePatch(patch, 10)).toBe(patch);
    });

    it("truncates patch when over limit", () => {
      const lines = Array.from({ length: 20 }, (_, i) => `line${i}`);
      const patch = lines.join("\n");
      const result = truncatePatch(patch, 5);
      expect(result).toContain("line0");
      expect(result).toContain("line4");
      expect(result).toContain("truncated");
      expect(result).not.toContain("line19");
    });
  });
});

describe("reviewPoster", () => {
  const sampleReview: PullRequestReview = {
    summary: "Adds user authentication with JWT tokens.",
    overallAssessment: "comment",
    findings: [
      {
        category: "security",
        severity: "critical",
        file: "src/auth.ts",
        line: 42,
        title: "Hardcoded secret",
        description: "JWT secret is hardcoded in source.",
        suggestion: "Use environment variable for JWT_SECRET.",
      },
      {
        category: "bug",
        severity: "warning",
        file: "src/auth.ts",
        line: 78,
        title: "Missing null check",
        description: "User object may be undefined.",
      },
      {
        category: "improvement",
        severity: "suggestion",
        file: "src/auth.ts",
        line: 10,
        title: "Extract validation",
        description: "Consider extracting token validation logic.",
      },
    ],
    highlights: ["Good test coverage for login flow"],
    risks: ["Token expiry not configured"],
  };

  it("formats review body with all sections", () => {
    const body = formatReviewBody(sampleReview);
    expect(body).toContain("AI Pull Request Review");
    expect(body).toContain("Adds user authentication");
    expect(body).toContain("Hardcoded secret");
    expect(body).toContain("Missing null check");
    expect(body).toContain("Good test coverage");
    expect(body).toContain("Token expiry not configured");
  });

  it("builds GitHub review with inline comments for critical/warning", () => {
    const review = buildGitHubReview(sampleReview);
    expect(review.event).toBe("COMMENT");
    expect(review.comments).toHaveLength(2);
    expect(review.comments[0].path).toBe("src/auth.ts");
    expect(review.comments[0].line).toBe(42);
    expect(review.comments[0].body).toContain("Hardcoded secret");
  });

  it("handles empty findings", () => {
    const emptyReview: PullRequestReview = {
      summary: "Looks good.",
      overallAssessment: "approve",
      findings: [],
      highlights: [],
      risks: [],
    };
    const body = formatReviewBody(emptyReview);
    expect(body).toContain("No issues found");
    const ghReview = buildGitHubReview(emptyReview);
    expect(ghReview.event).toBe("APPROVE");
    expect(ghReview.comments).toHaveLength(0);
  });
});

describe("shouldReviewAction", () => {
  it("is tested via config defaults", async () => {
    const { shouldReviewAction } = await import("../src/handlers/pullRequestHandler.js");
    expect(shouldReviewAction("opened")).toBe(true);
    expect(shouldReviewAction("synchronize")).toBe(true);
    expect(shouldReviewAction("reopened")).toBe(true);
    expect(shouldReviewAction("closed")).toBe(false);
    expect(shouldReviewAction("labeled")).toBe(false);
  });
});
