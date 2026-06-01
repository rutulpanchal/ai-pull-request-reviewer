import OpenAI from "openai";
import { config } from "../config.js";
import { buildReviewPrompt, SYSTEM_PROMPT } from "../prompts/reviewPrompt.js";
import type { PullRequestContext, PullRequestReview } from "../types/review.js";

export class AIReviewer {
  private client: OpenAI;

  constructor(apiKey?: string) {
    this.client = new OpenAI({ apiKey: apiKey ?? config.openai.apiKey });
  }

  async reviewPullRequest(context: PullRequestContext): Promise<PullRequestReview> {
    if (context.files.length === 0) {
      return {
        summary: "No reviewable files found in this pull request (binary files, lock files, or generated assets were skipped).",
        overallAssessment: "comment",
        findings: [],
        highlights: [],
        risks: [],
      };
    }

    const userPrompt = buildReviewPrompt({
      title: context.title,
      body: context.body,
      author: context.author,
      baseBranch: context.baseBranch,
      headBranch: context.headBranch,
      files: context.files,
    });

    const response = await this.client.chat.completions.create({
      model: config.openai.model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Empty response from AI model");
    }

    return this.parseReviewResponse(content);
  }

  private parseReviewResponse(content: string): PullRequestReview {
    const parsed = JSON.parse(content) as Partial<PullRequestReview>;

    return {
      summary: parsed.summary ?? "Review completed.",
      overallAssessment: this.validateAssessment(parsed.overallAssessment),
      findings: (parsed.findings ?? []).map((f) => ({
        category: f.category ?? "improvement",
        severity: f.severity ?? "info",
        file: f.file ?? "unknown",
        line: f.line,
        endLine: f.endLine,
        title: f.title ?? "Finding",
        description: f.description ?? "",
        suggestion: f.suggestion,
      })),
      highlights: parsed.highlights ?? [],
      risks: parsed.risks ?? [],
    };
  }

  private validateAssessment(
    value: string | undefined
  ): PullRequestReview["overallAssessment"] {
    if (value === "approve" || value === "request_changes" || value === "comment") {
      return value;
    }
    return "comment";
  }
}
