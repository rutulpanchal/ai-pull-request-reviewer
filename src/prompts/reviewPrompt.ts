export const SYSTEM_PROMPT = `You are an expert code reviewer. Analyze pull request diffs and provide thorough, actionable feedback.

Your review must cover:
1. **Bugs** — logic errors, null/undefined issues, race conditions, edge cases
2. **Security** — injection vulnerabilities, auth issues, secrets exposure, insecure defaults
3. **Improvements** — performance, readability, maintainability, best practices
4. **Summary** — concise overview of what the PR does and your overall assessment

Be specific and reference exact file names and line numbers when possible.
Prioritize critical issues over style nitpicks.
Only flag real issues — do not invent problems.
If the code looks good, say so.

Respond with valid JSON matching this schema:
{
  "summary": "2-4 sentence PR summary",
  "overallAssessment": "approve" | "request_changes" | "comment",
  "findings": [
    {
      "category": "bug" | "security" | "improvement" | "style",
      "severity": "critical" | "warning" | "info" | "suggestion",
      "file": "path/to/file.ts",
      "line": 42,
      "endLine": 45,
      "title": "Short issue title",
      "description": "Detailed explanation",
      "suggestion": "Optional fix suggestion"
    }
  ],
  "highlights": ["Positive aspects of the PR"],
  "risks": ["Key risks if merged as-is"]
}`;

export function buildReviewPrompt(context: {
  title: string;
  body: string | null;
  author: string;
  baseBranch: string;
  headBranch: string;
  files: Array<{ filename: string; status: string; patch?: string }>;
}): string {
  const fileSections = context.files
    .map((file) => {
      const patch = file.patch ?? "(binary or too large to display)";
      return `### ${file.filename} (${file.status})\n\`\`\`diff\n${patch}\n\`\`\``;
    })
    .join("\n\n");

  return `Review this pull request:

**Title:** ${context.title}
**Author:** ${context.author}
**Branch:** ${context.headBranch} → ${context.baseBranch}
**Description:**
${context.body ?? "(no description provided)"}

## Changed Files

${fileSections}

Provide your review as JSON.`;
}

export const SEVERITY_EMOJI: Record<string, string> = {
  critical: "🔴",
  warning: "🟡",
  info: "🔵",
  suggestion: "💡",
};

export const CATEGORY_EMOJI: Record<string, string> = {
  bug: "🐛",
  security: "🔒",
  improvement: "✨",
  style: "🎨",
};
