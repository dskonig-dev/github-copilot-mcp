# GitHub Copilot MCP Server

MCP server to fetch GitHub Copilot suggestion comments from Pull Requests via GraphQL.
Built for use with Cursor IDE.

## Tools

| Tool | Description |
|------|-------------|
| `github_get_copilot_pr_comments` | Fetch Copilot (or all) review comments on a PR |
| `github_list_prs` | List PRs in a repo (discover PR numbers) |

## Setup

### 1. Create a GitHub Personal Access Token (PAT)

Go to: https://github.com/settings/tokens  
Required scope: **`repo`** (for private repos) or **`public_repo`** (for public)

### 2. Build the server

```bash
npm install
npm run build
```

### 3. Configure Cursor

Add this to your Cursor MCP config file (`.cursor/mcp.json` or global `~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "github-copilot": {
      "command": "node",
      "args": ["/absolute/path/to/github-copilot-mcp/dist/index.js"],
      "env": {
        "GITHUB_TOKEN": "ghp_your_token_here"
      }
    }
  }
}
```

> Replace `/absolute/path/to/github-copilot-mcp` with the actual path on your machine.

### 4. Restart Cursor

After saving the config, restart Cursor. You should see the server listed in **Settings → MCP**.

## Usage in Cursor

Example prompts you can use:

```
List open PRs in my-org/my-repo

Show me Copilot suggestions on PR #42 in my-org/my-repo

Fetch all review comments (not just Copilot) on PR #10 in routeware/elements
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GITHUB_TOKEN` | ✅ Yes | GitHub PAT with `repo` scope |

## Notes

- `copilot_only: true` (default) filters comments where the author login matches:
  `copilot`, `copilot[bot]`, or `github-actions[bot]`
- Set `copilot_only: false` to get all human + bot review comments
- The `diffHunk` is truncated to 20 lines in the markdown output to keep context manageable
