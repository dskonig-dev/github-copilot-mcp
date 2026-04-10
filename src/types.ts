// src/types.ts

export interface CopilotComment {
  id: string;
  body: string;
  /** Extracted code from a ```suggestion block in the body, if present. */
  suggestion: string | null;
  /** GraphQL node ID of the review thread — required for resolveReviewThread mutation. */
  threadId: string;
  path: string | null;
  line: number | null;
  diffHunk: string | null;
  author: string;
  createdAt: string;
  url: string;
  state: string; // PENDING, SUBMITTED, DISMISSED
  outdated: boolean;
}

export interface PullRequestSummary {
  number: number;
  title: string;
  state: string;
  author: string;
  createdAt: string;
  url: string;
  reviewCount: number;
}

// Raw GitHub GraphQL response shapes
export interface GitHubReviewComment {
  id: string;
  body: string;
  path: string | null;
  line: number | null;
  diffHunk: string | null;
  createdAt: string;
  url: string;
  outdated: boolean;
  author: { login: string } | null;
}

export interface GitHubReview {
  id: string;
  state: string;
  author: { login: string } | null;
  comments: {
    nodes: GitHubReviewComment[];
  };
}

/** Pull request review thread (GraphQL PullRequestReviewThread). */
export interface GitHubReviewThreadNode {
  id: string;
  isResolved: boolean;
  path: string | null;
  line: number | null;
  comments: {
    nodes: Array<{
      databaseId: string | number;
      body: string;
      author: { login: string } | null;
    }>;
  };
}

export interface GitHubPRData {
  repository: {
    pullRequest: {
      reviewThreads: {
        nodes: GitHubReviewThreadNode[];
      };
    } | null;
  } | null;
}

export interface GitHubPRListData {
  repository: {
    pullRequests: {
      nodes: Array<{
        number: number;
        title: string;
        state: string;
        createdAt: string;
        url: string;
        author: { login: string } | null;
        reviews: { totalCount: number };
      }>;
    };
  } | null;
}
