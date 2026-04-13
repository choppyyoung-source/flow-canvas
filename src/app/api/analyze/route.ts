import { NextRequest, NextResponse } from "next/server";
import { parseProject } from "@/lib/parser";
import JSZip from "jszip";

export const runtime = "nodejs";

// Allowed extensions for parsing
const RELEVANT_EXTENSIONS = [".tsx", ".jsx", ".ts", ".js", ".css", ".scss", ".json"];

function isRelevantFile(name: string): boolean {
  return RELEVANT_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * POST /api/analyze
 * Accepts either:
 *   - JSON body with { url: "https://github.com/user/repo" }
 *   - FormData with a zip file
 */
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      return handleZipUpload(request);
    }

    const body = await request.json();
    if (body.url) {
      return handleGitHub(body.url, body.token);
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleGitHub(url: string, token?: string) {
  // Parse GitHub URL to get owner/repo
  const match = url.match(
    /github\.com\/([^/]+)\/([^/]+?)(?:\.git)?(?:\/|$)/
  );
  if (!match) {
    return NextResponse.json(
      { error: "Invalid GitHub URL" },
      { status: 400 }
    );
  }

  const [, owner, repo] = match;

  const headers: Record<string, string> = {
    "User-Agent": "flow-canvas",
    Accept: "application/vnd.github+json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Get default branch from repo metadata
  let defaultBranch = "main";
  try {
    const metaRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers }
    );
    if (metaRes.ok) {
      const meta = await metaRes.json();
      defaultBranch = meta.default_branch || "main";
    } else {
      const errBody = await metaRes.json().catch(() => ({}));
      const ghMsg = errBody.message || "";
      console.error(`[analyze] GitHub repo metadata ${metaRes.status}: ${ghMsg}`);

      if (metaRes.status === 404) {
        return NextResponse.json(
          { error: `레포지토리를 찾을 수 없습니다. Private 레포라면 GitHub Settings > Applications에서 이 앱에 조직 접근 권한을 부여해주세요. (${ghMsg})` },
          { status: 404 }
        );
      } else if (metaRes.status === 401 || metaRes.status === 403) {
        return NextResponse.json(
          { error: `GitHub 인증 실패: ${ghMsg}. Disconnect 후 다시 로그인해주세요.` },
          { status: 401 }
        );
      }
    }
  } catch {
    // fall through to try main/master
  }

  // Try default branch first, then fallbacks
  const branchesToTry = [defaultBranch];
  if (defaultBranch !== "main") branchesToTry.push("main");
  if (defaultBranch !== "master") branchesToTry.push("master");

  let response: Response | null = null;
  for (const branch of branchesToTry) {
    const zipUrl = `https://api.github.com/repos/${owner}/${repo}/zipball/${branch}`;
    response = await fetch(zipUrl, {
      headers,
      redirect: "follow",
    });
    if (response.ok) break;
  }

  if (!response || !response.ok) {
    return NextResponse.json(
      { error: `Failed to fetch repository: ${response?.statusText || "Unknown error"}` },
      { status: 400 }
    );
  }

  const buffer = await response.arrayBuffer();
  const { codeFiles, allFiles } = await extractFilesFromZip(Buffer.from(buffer));
  const project = parseProject(repo, codeFiles);
  project.allFiles = allFiles;

  return NextResponse.json(project);
}

async function handleZipUpload(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File;

  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const { codeFiles, allFiles } = await extractFilesFromZip(Buffer.from(buffer));
  const projectName = file.name.replace(/\.zip$/, "");
  const project = parseProject(projectName, codeFiles);
  project.allFiles = allFiles;

  return NextResponse.json(project);
}

// Binary file extensions that should NOT be read as text
const BINARY_EXTENSIONS = [
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".webp", ".avif",
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".mp3", ".mp4", ".webm", ".ogg",
  ".zip", ".tar", ".gz",
  ".pdf", ".wasm",
];

const SKIP_DIRS = ["node_modules/", ".next/", "dist/", ".git/", "__pycache__/", ".turbo/"];

async function extractFilesFromZip(
  buffer: Buffer
): Promise<{ codeFiles: Map<string, string>; allFiles: Record<string, string> }> {
  const zip = await JSZip.loadAsync(buffer);
  const codeFiles = new Map<string, string>();
  const allFiles: Record<string, string> = {};

  const entries = Object.entries(zip.files);

  // Find root prefix (GitHub zips have a root folder like "user-repo-hash/")
  let rootPrefix = "";
  if (entries.length > 0) {
    const firstDir = entries.find(([, f]) => f.dir);
    if (firstDir) {
      rootPrefix = firstDir[0];
    }
  }

  await Promise.all(
    entries.map(async ([relativePath, zipEntry]) => {
      if (zipEntry.dir) return;

      const cleanPath = rootPrefix
        ? relativePath.replace(rootPrefix, "")
        : relativePath;

      // Skip build artifacts and deps
      if (SKIP_DIRS.some((d) => cleanPath.includes(d))) return;

      // Skip binary files for the allFiles map (they can't be stored as text)
      const ext = cleanPath.substring(cleanPath.lastIndexOf(".")).toLowerCase();
      const isBinary = BINARY_EXTENSIONS.includes(ext);

      if (!isBinary) {
        try {
          const content = await zipEntry.async("string");
          allFiles[cleanPath] = content;

          // Also add to code files map if relevant for parsing
          if (isRelevantFile(cleanPath)) {
            codeFiles.set(cleanPath, content);
          }
        } catch {
          // Skip files that can't be read as text
        }
      }
    })
  );

  return { codeFiles, allFiles };
}
