import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json({ error: "No token provided" }, { status: 401 });
  }

  const query = req.nextUrl.searchParams.get("q") || "";
  const page = parseInt(req.nextUrl.searchParams.get("page") || "1", 10);
  const perPage = 30;

  try {
    let url: string;
    let repos: Array<{
      id: number;
      name: string;
      full_name: string;
      description: string | null;
      private: boolean;
      html_url: string;
      language: string | null;
      stargazers_count: number;
      updated_at: string;
      owner: { login: string; avatar_url: string };
    }>;

    if (query.trim()) {
      // Search user's repos
      const searchRes = await fetch(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}+user:@me&sort=updated&per_page=${perPage}&page=${page}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
          },
        }
      );
      if (!searchRes.ok) {
        // Fallback: search all repos the user has access to
        const fallbackRes = await fetch(
          `https://api.github.com/user/repos?sort=updated&per_page=${perPage}&page=${page}&affiliation=owner,collaborator,organization_member`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
            },
          }
        );
        const allRepos = await fallbackRes.json();
        const q = query.toLowerCase();
        repos = Array.isArray(allRepos)
          ? allRepos.filter(
              (r: { name: string; description: string | null }) =>
                r.name.toLowerCase().includes(q) ||
                (r.description && r.description.toLowerCase().includes(q))
            )
          : [];
      } else {
        const data = await searchRes.json();
        repos = data.items || [];
      }
    } else {
      // List user's repos sorted by recently updated
      const res = await fetch(
        `https://api.github.com/user/repos?sort=updated&per_page=${perPage}&page=${page}&affiliation=owner,collaborator,organization_member`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
          },
        }
      );
      if (!res.ok) {
        const err = await res.json();
        return NextResponse.json(
          { error: err.message || "Failed to fetch repos" },
          { status: res.status }
        );
      }
      repos = await res.json();
    }

    const result = (Array.isArray(repos) ? repos : []).map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description,
      private: r.private,
      url: r.html_url,
      language: r.language,
      stars: r.stargazers_count,
      updatedAt: r.updated_at,
      owner: {
        login: r.owner.login,
        avatar: r.owner.avatar_url,
      },
    }));

    return NextResponse.json({ repos: result });
  } catch {
    return NextResponse.json({ error: "Failed to fetch repositories" }, { status: 500 });
  }
}
