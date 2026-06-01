# AI Pull Request Reviewer

A GitHub App that automatically reviews pull requests using AI. It finds bugs and security issues, suggests code improvements, and generates PR summaries.

## Features

- **Automatic PR reviews** — triggers on PR open, sync, and reopen
- **Bug detection** — logic errors, null checks, edge cases, race conditions
- **Security scanning** — injection vulnerabilities, auth issues, secrets exposure
- **Code improvements** — performance, readability, maintainability suggestions
- **PR summaries** — concise overview of changes and overall assessment
- **Inline comments** — critical and warning findings posted directly on code lines
- **Manual trigger** — comment `/review` or `@ai-reviewer` on any PR

## Architecture

```
GitHub PR Event → Webhook Server → Fetch Diff → AI Review → Post Review Comments
```

| Component | Purpose |
|-----------|---------|
| `src/index.ts` | Express server + webhook routing |
| `src/handlers/` | PR event handlers |
| `src/services/aiReviewer.ts` | OpenAI integration |
| `src/services/githubClient.ts` | GitHub API (Octokit) |
| `src/services/reviewPoster.ts` | Format and post reviews |
| `src/services/diffParser.ts` | Filter and prepare diffs |

## Quick Start

### 1. Create a GitHub App

1. Go to [GitHub Developer Settings → GitHub Apps → New GitHub App](https://github.com/settings/apps/new)
2. Configure:
   - **Name:** AI Pull Request Reviewer
   - **Homepage URL:** your repo URL
   - **Webhook URL:** `https://your-domain.com/api/github/webhooks` (or Smee URL for local dev)
   - **Webhook secret:** generate a random string
   - **Permissions:**
     - Pull requests: Read & write
     - Contents: Read-only
     - Metadata: Read-only
     - Issues: Read & write
   - **Events:** Pull request, Issue comment, Installation
3. Generate a private key and note the App ID

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Fill in your values:

```env
GITHUB_APP_ID=123456
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----"
GITHUB_WEBHOOK_SECRET=your-webhook-secret
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o
```

### 4. Run Locally

For local development, use [Smee.io](https://smee.io/) to forward webhooks:

```bash
# Create a channel at https://smee.io and add to .env:
# WEBHOOK_PROXY_URL=https://smee.io/your-channel

npm run dev
```

Install the app on a test repository and open a PR to trigger a review.

### 5. Deploy

```bash
npm run build
npm start
```

Or with Docker:

```bash
docker build -t ai-pr-reviewer .
docker run -p 3000:3000 --env-file .env ai-pr-reviewer
```

## Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GITHUB_APP_ID` | Yes | — | GitHub App ID |
| `GITHUB_PRIVATE_KEY` | Yes | — | PEM private key (use `\n` for newlines) |
| `GITHUB_WEBHOOK_SECRET` | Yes | — | Webhook secret |
| `OPENAI_API_KEY` | Yes | — | OpenAI API key |
| `OPENAI_MODEL` | No | `gpt-4o` | Model for reviews |
| `PORT` | No | `3000` | Server port |
| `WEBHOOK_PROXY_URL` | No | — | Smee.io URL for local dev |
| `MAX_FILES_PER_REVIEW` | No | `20` | Max files sent to AI |
| `MAX_DIFF_LINES` | No | `500` | Max diff lines per file |
| `REVIEW_ON_OPEN` | No | `true` | Review when PR is opened |
| `REVIEW_ON_SYNC` | No | `true` | Review when PR is updated |

## How Reviews Work

1. A PR is opened, updated, or manually triggered
2. The app fetches changed files and their diffs from GitHub
3. Lock files, binaries, and generated assets are skipped
4. Diffs are sent to OpenAI with a structured review prompt
5. The AI returns findings categorized as bug, security, improvement, or style
6. A full review is posted on the PR with:
   - Summary and overall assessment
   - Grouped findings by category
   - Inline comments on critical/warning issues at specific lines

## Manual Review Trigger

Comment on any PR:

```
/review
```

or

```
@ai-reviewer please review this
```

## Development

```bash
npm run dev      # Start with hot reload
npm test         # Run tests
npm run lint     # Type check
npm run build    # Compile TypeScript
```

## License

MIT
