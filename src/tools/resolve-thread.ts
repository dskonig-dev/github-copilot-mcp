// src/tools/resolve-thread.ts

import { z } from "zod";
import { graphqlRequest, restRequest } from "../services/github-client.js";

// ----- GraphQL Mutation -----
const RESOLVE_THREAD_MUTATION = `
  mutation ResolveReviewThread($threadId: ID!) {
    resolveReviewThread(input: { threadId: $threadId }) {
      thread {
        id
        isResolved
      }
    }
  }
`;

interface ResolveThreadResponse {
  resolveReviewThread: {
    thread: { id: string; isResolved: boolean };
  };
}

interface GitHubReplyResponse {
  id: number;
  html_url: string;
  body: string;
  user: { login: string };
  created_at: string;
}

// ----- Zod Schema -----
export const ResolveThreadInputSchema = z.object({
  owner: z.string().min(1).describe("GitHub repository owner. Example: 'my-org'"),
  repo: z.string().min(1).describe("GitHub repository name. Example: 'my-api'"),
  pr_number: z.number().int().positive().describe("Pull request number. Example: 42"),
  comment_id: z
    .number()
    .int()
    .positive()
    .describe("The numeric databaseId of the Copilot review comment to reply to (from github_get_copilot_pr_comments)."),
  thread_id: z
    .string()
    .min(1)
    .describe("The GraphQL node ID of the review thread to resolve (threadId field from github_get_copilot_pr_comments)."),
  body: z
    .string()
    .min(1)
    .default("Suggestion reviewed and resolved — no further review needed on this thread.")
    .describe("Reply comment body to post before resolving the thread."),
}).strict();

export type ResolveThreadInput = z.infer<typeof ResolveThreadInputSchema>;

export interface ResolveThreadResult {
  reply: GitHubReplyResponse;
  threadId: string;
  isResolved: boolean;
}

// ----- Tool Handler -----
export async function resolveThread(
  params: ResolveThreadInput
): Promise<{ text: string; structured: ResolveThreadResult }> {
  // 1. Post the reply comment on the thread
  const reply = await restRequest<GitHubReplyResponse>(
    "POST",
    `/repos/${params.owner}/${params.repo}/pulls/${params.pr_number}/comments/${params.comment_id}/replies`,
    { body: params.body }
  );

  // 2. Resolve the review thread via GraphQL mutation
  const mutation = await graphqlRequest<ResolveThreadResponse>(
    RESOLVE_THREAD_MUTATION,
    { threadId: params.thread_id }
  );

  const thread = mutation.resolveReviewThread.thread;

  const text = [
    `## Thread resolved — ${params.owner}/${params.repo} PR #${params.pr_number}`,
    "",
    `**Reply posted**`,
    `- Comment ID: \`${reply.id}\``,
    `- Author: \`${reply.user?.login}\``,
    `- URL: ${reply.html_url}`,
    `- Body: ${reply.body}`,
    "",
    `**Thread resolved**`,
    `- Thread ID: \`${thread.id}\``,
    `- Is resolved: \`${thread.isResolved}\``,
  ].join("\n");

  return {
    text,
    structured: {
      reply,
      threadId: thread.id,
      isResolved: thread.isResolved,
    },
  };
}
