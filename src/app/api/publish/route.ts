import { NextRequest, NextResponse } from "next/server";

interface PublishRequest {
  token: string;
  owner: string;
  repo: string;
  branch?: string;
  files: { path: string; content: string; encoding?: "utf-8" | "base64" }[];
  commitMessage: string;
}

// GitHub API helper
async function ghFetch(url: string, token: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...((options.headers as Record<string, string>) || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${res.status}: ${text}`);
  }
  return res.json();
}

export async function POST(req: NextRequest) {
  try {
    const body: PublishRequest = await req.json();
    const { token, owner, repo, branch = "main", files, commitMessage } = body;

    if (!token || !owner || !repo || !files?.length) {
      return NextResponse.json(
        { error: "Missing required fields: token, owner, repo, files" },
        { status: 400 }
      );
    }

    const baseUrl = `https://api.github.com/repos/${owner}/${repo}`;

    // 1. Get the latest commit SHA on the branch
    let branchData;
    try {
      branchData = await ghFetch(`${baseUrl}/git/refs/heads/${branch}`, token);
    } catch {
      return NextResponse.json(
        { error: `Branch '${branch}' not found. Make sure the repo and branch exist.` },
        { status: 404 }
      );
    }
    const latestCommitSha = branchData.object.sha;

    // 2. Get the tree of the latest commit
    const commitData = await ghFetch(
      `${baseUrl}/git/commits/${latestCommitSha}`,
      token
    );
    const baseTreeSha = commitData.tree.sha;

    // 3. Create blobs for each file
    const treeItems = await Promise.all(
      files.map(async (file) => {
        const blob = await ghFetch(`${baseUrl}/git/blobs`, token, {
          method: "POST",
          body: JSON.stringify({
            content: file.content,
            encoding: file.encoding || "utf-8",
          }),
        });
        return {
          path: file.path,
          mode: "100644" as const,
          type: "blob" as const,
          sha: blob.sha,
        };
      })
    );

    // 4. Create a new tree
    const newTree = await ghFetch(`${baseUrl}/git/trees`, token, {
      method: "POST",
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: treeItems,
      }),
    });

    // 5. Create a new commit
    const newCommit = await ghFetch(`${baseUrl}/git/commits`, token, {
      method: "POST",
      body: JSON.stringify({
        message: commitMessage,
        tree: newTree.sha,
        parents: [latestCommitSha],
      }),
    });

    // 6. Update the branch ref
    await ghFetch(`${baseUrl}/git/refs/heads/${branch}`, token, {
      method: "PATCH",
      body: JSON.stringify({ sha: newCommit.sha }),
    });

    return NextResponse.json({
      success: true,
      commitSha: newCommit.sha,
      commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Verify token + list repos
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  try {
    // Verify token by getting user info
    const user = await ghFetch("https://api.github.com/user", token);
    // Get repos
    const repos = await ghFetch(
      "https://api.github.com/user/repos?sort=updated&per_page=20",
      token
    );

    return NextResponse.json({
      user: { login: user.login, avatar: user.avatar_url },
      repos: repos.map((r: { full_name: string; default_branch: string; private: boolean }) => ({
        fullName: r.full_name,
        defaultBranch: r.default_branch,
        private: r.private,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid token";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
