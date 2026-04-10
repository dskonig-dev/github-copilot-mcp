// src/tools/reply-to-comment.ts

import { z } from "zod";
import { restRequest } from "../services/github-client.js";

// ----- Zod Schema -----
export const ReplyToCommentInputSchema = z.object({
  owner: z.string().min(1).describe("GitHub repository owner (user or org). Example: 'microsoft'"),
  repo: z.string().min(1).describe("GitHub repository name. Example: 'vscode'"),
  pr_number: z.number().int().positive().describe("Pull request number. Example: 42"),
  comment_id: z.number().int().positive().describe("The databaseId of the review comment to reply to (from get_copilot_pr_comments)."),
  body: z
    .string()
    .min(1)
    .default("Suggestion reviewed and resolved — no further review needed on this thread.")
    .describe("The text of the reply comment to post."),
}).strict();

export type ReplyToCommentInput = z.infer<typeof ReplyToCommentInputSchema>;

interface GitHubReplyResponse {
  id: number;
  html_url: string;
  body: string;
  user: { login: string };
  created_at: string;
}

// ----- Tool Handler -----
export async function replyToComment(
  params: ReplyToCommentInput
): Promise<{ text: string; structured: GitHubReplyResponse }> {
  const result = await restRequest<GitHubReplyResponse>(
    "POST",
    `/repos/${params.owner}/${params.repo}/pulls/${params.pr_number}/comments/${params.comment_id}/replies`,
    { body: params.body }
  );

  const text = [
    `## Reply posted on PR #${params.pr_number} — ${params.owner}/${params.repo}`,
    "",
    `**Comment ID:** ${result.id}`,
    `**Author:** \`${result.user?.login}\``,
    `**URL:** ${result.html_url}`,
    "",
    `**Body:**`,
    result.body,
  ].join("\n");

  return { text, structured: result };
}
