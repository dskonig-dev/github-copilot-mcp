// src/tools/list-prs.ts

import { z } from "zod";
import { graphqlRequest } from "../services/github-client.js";
import type { GitHubPRListData, PullRequestSummary } from "../types.js";

const LIST_PRS_QUERY = `
  query ListPullRequests($owner: String!, $repo: String!, $states: [PullRequestState!], $first: Int!) {
    repository(owner: $owner, name: $repo) {
      pullRequests(states: $states, first: $first, orderBy: { field: UPDATED_AT, direction: DESC }) {
        nodes {
          number
          title
          state
          createdAt
          url
          author {
            login
          }
          reviews {
            totalCount
          }
        }
      }
    }
  }
`;

export const ListPRsInputSchema = z.object({
  owner: z.string().min(1).describe("GitHub repository owner (user or org). Example: 'microsoft'"),
  repo: z.string().min(1).describe("GitHub repository name. Example: 'vscode'"),
  state: z
    .enum(["OPEN", "CLOSED", "MERGED"])
    .default("OPEN")
    .describe("Filter PRs by state. Options: OPEN, CLOSED, MERGED (default: OPEN)"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Max number of PRs to return (default: 20, max: 100)"),
}).strict();

export type ListPRsInput = z.infer<typeof ListPRsInputSchema>;

export async function listPullRequests(
  params: ListPRsInput
): Promise<{ text: string; structured: PullRequestSummary[] }> {
  const data = await graphqlRequest<GitHubPRListData>(LIST_PRS_QUERY, {
    owner: params.owner,
    repo: params.repo,
    states: [params.state],
    first: params.limit,
  });

  const nodes = data.repository?.pullRequests.nodes ?? [];

  if (nodes.length === 0) {
    return {
      text: `No ${params.state} pull requests found in ${params.owner}/${params.repo}.`,
      structured: [],
    };
  }

  const prs: PullRequestSummary[] = nodes.map((n) => ({
    number: n.number,
    title: n.title,
    state: n.state,
    author: n.author?.login ?? "unknown",
    createdAt: n.createdAt,
    url: n.url,
    reviewCount: n.reviews.totalCount,
  }));

  const lines: string[] = [
    `## Pull Requests — ${params.owner}/${params.repo} (${params.state})`,
    `**Total shown:** ${prs.length}`,
    "",
    "| # | Title | Author | Reviews | Created |",
    "|---|-------|--------|---------|---------|",
    ...prs.map(
      (pr) =>
        `| [#${pr.number}](${pr.url}) | ${pr.title} | ${pr.author} | ${pr.reviewCount} | ${pr.createdAt.split("T")[0]} |`
    ),
  ];

  return { text: lines.join("\n"), structured: prs };
}
