// src/tools/copilot-comments.ts

import { z } from "zod";
import { graphqlRequest } from "../services/github-client.js";
import type {
  CopilotComment,
  GitHubPRData,
  GitHubReviewThreadNode,
} from "../types.js";

// ----- GraphQL Query -----
const PR_COPILOT_COMMENTS_QUERY = `
  query GetUnresolvedCopilotComments(
    $owner: String!
    $repo: String!
    $pr: Int!
    $threadsFirst: Int!
    $commentsPerThread: Int!
  ) {
    repository(owner: $owner, name: $repo) {
      pullRequest(number: $pr) {
        reviewThreads(first: $threadsFirst) {
          nodes {
            id
            isResolved
            path
            line
            comments(first: $commentsPerThread) {
              nodes {
                databaseId
                body
                author {
                  login
                }
              }
            }
          }
        }
      }
    }
  }
`;

// ----- Zod Schemas -----
export const GetCopilotCommentsInputSchema = z.object({
  owner: z.string().min(1).describe("GitHub repository owner (user or org). Example: 'microsoft'"),
  repo: z.string().min(1).describe("GitHub repository name. Example: 'vscode'"),
  pr_number: z.number().int().positive().describe("Pull request number. Example: 42"),
  copilot_only: z
    .boolean()
    .default(true)
    .describe("If true, filters only comments authored by 'github-actions[bot]' or 'copilot'. Set false to include all review comments."),
  max_reviews: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(100)
    .describe("Maximum review threads to fetch (reviewThreads first; default: 100)"),
  comments_per_thread: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10)
    .describe("Maximum comments per thread (default: 10)"),
}).strict();

export type GetCopilotCommentsInput = z.infer<typeof GetCopilotCommentsInputSchema>;

// ----- Helpers -----

/** Extracts the code inside a ```suggestion ... ``` block, or null if none. */
function extractSuggestion(body: string): string | null {
  const match = body.match(/```suggestion\r?\n([\s\S]*?)```/);
  return match ? match[1].trimEnd() : null;
}

const COPILOT_AUTHORS = new Set([
  "github-actions[bot]",
  "copilot",
  "copilot[bot]",
  "copilot-pull-request-reviewer"
]);

function isCopilotAuthor(login: string): boolean {
  return COPILOT_AUTHORS.has(login.toLowerCase());
}

function extractComments(
  threads: GitHubReviewThreadNode[],
  copilotOnly: boolean
): CopilotComment[] {
  const comments: CopilotComment[] = [];

  for (const thread of threads) {
    if (thread.isResolved) {
      continue;
    }

    for (const node of thread.comments.nodes) {
      const commentAuthor = node.author?.login ?? "unknown";

      if (copilotOnly && !isCopilotAuthor(commentAuthor)) {
        continue;
      }

      comments.push({
        id: String(node.databaseId),
        body: node.body,
        suggestion: extractSuggestion(node.body),
        threadId: thread.id,
        path: thread.path,
        line: thread.line,
        diffHunk: null,
        author: commentAuthor,
        createdAt: "",
        url: "",
        state: thread.isResolved ? "RESOLVED" : "UNRESOLVED",
        outdated: false,
      });
    }
  }

  return comments;
}

function formatMarkdown(
  owner: string,
  repo: string,
  prNumber: number,
  comments: CopilotComment[]
): string {
  if (comments.length === 0) {
    return `No Copilot suggestion comments found on PR #${prNumber} in ${owner}/${repo}.`;
  }

  const lines: string[] = [
    `## Copilot Comments — ${owner}/${repo} PR #${prNumber}`,
    `**Total comments:** ${comments.length}`,
    "",
  ];

  for (const c of comments) {
    lines.push(`---`);
    lines.push(`### ${c.path ?? "(no file)"} ${c.line ? `(line ${c.line})` : ""}`);
    lines.push(`- **Comment ID:** \`${c.id}\``);
    lines.push(`- **Thread ID:** \`${c.threadId}\``);
    lines.push(`- **Author:** \`${c.author}\``);
    lines.push(`- **State:** \`${c.state}\`${c.outdated ? " ⚠️ _outdated_" : ""}`);
    if (c.createdAt) {
      lines.push(`- **Created:** ${c.createdAt}`);
    }
    if (c.url) {
      lines.push(`- **URL:** ${c.url}`);
    }
    lines.push("");
    lines.push(`**Comment:**`);
    lines.push("```");
    lines.push(c.body.trim());
    lines.push("```");
    if (c.suggestion !== null) {
      lines.push("");
      lines.push("**Suggested code:**");
      lines.push("```");
      lines.push(c.suggestion);
      lines.push("```");
    }
    if (c.diffHunk) {
      lines.push("");
      lines.push("**Diff context:**");
      lines.push("```diff");
      // Trim to avoid huge diffs in context
      const hunk = c.diffHunk.split("\n").slice(0, 20).join("\n");
      lines.push(hunk);
      if (c.diffHunk.split("\n").length > 20) lines.push("... (truncated)");
      lines.push("```");
    }
    lines.push("");
  }

  return lines.join("\n");
}

// ----- Tool Handler -----
export async function getCopilotComments(
  params: GetCopilotCommentsInput
): Promise<{ text: string; structured: CopilotComment[] }> {
  const data = await graphqlRequest<GitHubPRData>(PR_COPILOT_COMMENTS_QUERY, {
    owner: params.owner,
    repo: params.repo,
    pr: params.pr_number,
    threadsFirst: params.max_reviews,
    commentsPerThread: params.comments_per_thread,
  });

  const pr = data.repository?.pullRequest;
  if (!pr) {
    throw new Error(
      `PR #${params.pr_number} not found in ${params.owner}/${params.repo}. ` +
      "Check that the repo is accessible with your GITHUB_TOKEN."
    );
  }

  const comments = extractComments(pr.reviewThreads.nodes, params.copilot_only);
  const text = formatMarkdown(params.owner, params.repo, params.pr_number, comments);

  return { text, structured: comments };
}
