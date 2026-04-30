// src/index.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import {
  GetCopilotCommentsInputSchema,
  getCopilotComments,
} from "./tools/copilot-comments.js";
import { ListPRsInputSchema, listPullRequests } from "./tools/list-prs.js";
import { ReplyToCommentInputSchema, replyToComment } from "./tools/reply-to-comment.js";
import { ResolveThreadInputSchema, resolveThread } from "./tools/resolve-thread.js";

// ---- Server init ----
const server = new McpServer({
  name: "github-copilot-mcp-server",
  version: "1.0.0",
});

// ---- Tool: get_copilot_pr_comments ----
server.registerTool(
  "github_get_copilot_pr_comments",
  {
    title: "Get Copilot Suggestion Comments on a PR",
    description: `Fetches Copilot AI suggestion comments from a GitHub Pull Request using GraphQL.

Retrieves review comments authored by Copilot (or any reviewer) on a specific PR.
Useful for reviewing, auditing, or summarizing Copilot suggestions before merging.

Args:
  - owner (string): GitHub repo owner. Example: 'my-org'
  - repo (string): GitHub repo name. Example: 'my-api'
  - pr_number (number): Pull request number. Example: 42
  - copilot_only (boolean): Filter to only Copilot-authored comments (default: true)
  - max_reviews (number): Max reviews to fetch (default: 50, max: 100)

Returns:
  Markdown summary with each comment's file path, line, body, diff hunk, and URL.
  Also returns structured JSON data with the full comment list.

Examples:
  - "Show me Copilot suggestions on PR #12 in my-org/my-api"
  - "List all review comments (including humans) on PR #5"

Error handling:
  - Returns error if GITHUB_TOKEN is not set
  - Returns error if PR or repo is not found or inaccessible`,
    inputSchema: GetCopilotCommentsInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { text, structured } = await getCopilotComments(params);
      return {
        content: [{ type: "text", text }],
        structuredContent: { comments: structured },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  }
);

// ---- Tool: github_list_prs ----
server.registerTool(
  "github_list_prs",
  {
    title: "List Pull Requests",
    description: `Lists pull requests in a GitHub repository, ordered by most recently updated.

Useful for discovering PR numbers before fetching Copilot comments.

Args:
  - owner (string): GitHub repo owner. Example: 'my-org'
  - repo (string): GitHub repo name. Example: 'my-api'
  - state ('OPEN' | 'CLOSED' | 'MERGED'): Filter by state (default: 'OPEN')
  - limit (number): Max PRs to return (default: 20, max: 100)

Returns:
  A markdown table with PR number, title, author, review count, and creation date.

Examples:
  - "List open PRs in my-org/my-api"
  - "Show the last 50 closed PRs in routeware/elements"`,
    inputSchema: ListPRsInputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { text, structured } = await listPullRequests(params);
      return {
        content: [{ type: "text", text }],
        structuredContent: { pullRequests: structured },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  }
);

// ---- Tool: github_reply_to_pr_comment ----
server.registerTool(
  "github_reply_to_pr_comment",
  {
    title: "Reply to a PR Review Comment",
    description: `Posts a reply comment to an existing pull request review comment on GitHub.

Use this to respond to a Copilot suggestion or any review thread comment.
The comment_id comes from the 'id' field returned by github_get_copilot_pr_comments.

Args:
  - owner (string): GitHub repo owner. Example: 'my-org'
  - repo (string): GitHub repo name. Example: 'my-api'
  - pr_number (number): Pull request number. Example: 42
  - comment_id (number): The databaseId of the comment to reply to.
  - body (string): The text of the reply to post.

Returns:
  Confirmation with the new comment's ID and URL.

Error handling:
  - Returns error if GITHUB_TOKEN is not set or lacks write access
  - Returns error if the comment or PR is not found`,
    inputSchema: ReplyToCommentInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { text, structured } = await replyToComment(params);
      return {
        content: [{ type: "text", text }],
        structuredContent: { reply: structured },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  }
);

// ---- Tool: github_resolve_copilot_thread ----
server.registerTool(
  "github_resolve_copilot_thread",
  {
    title: "Reply and Resolve a Copilot Review Thread",
    description: `Posts a reply comment on a Copilot suggestion thread and then marks the thread as resolved.

Use this after reviewing a Copilot suggestion to acknowledge it and close the thread in one step.
Both comment_id and thread_id are returned by github_get_copilot_pr_comments.

Args:
  - owner (string): GitHub repo owner. Example: 'my-org'
  - repo (string): GitHub repo name. Example: 'my-api'
  - pr_number (number): Pull request number. Example: 42
  - comment_id (number): The numeric databaseId of the Copilot comment to reply to.
  - thread_id (string): The GraphQL node ID of the thread to resolve (threadId field).
  - body (string): Reply text to post before resolving. Example: 'Applied the suggestion.'

Returns:
  Confirmation of the posted reply and the resolved thread state.

Error handling:
  - Returns error if GITHUB_TOKEN is not set or lacks write access
  - Returns error if the comment, thread, or PR is not found`,
    inputSchema: ResolveThreadInputSchema,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const { text, structured } = await resolveThread(params);
      return {
        content: [{ type: "text", text }],
        structuredContent: { reply: structured.reply, threadId: structured.threadId, isResolved: structured.isResolved },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  }
);

// ---- Start stdio transport ----
async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // Log to stderr so it doesn't pollute the MCP stdio channel
  process.stderr.write("GitHub Copilot MCP server running (stdio)\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
