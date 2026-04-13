import { NextRequest, NextResponse } from "next/server";
import { spawn, ChildProcess, execSync } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";

export const runtime = "nodejs";

// Track the running dev server globally so we can kill it on reset
let devProcess: ChildProcess | null = null;
let currentProjectDir: string | null = null;
let currentPort: number | null = null;

function findAvailablePort(): number {
  // Pick a random port in range 4000-5000
  return 4000 + Math.floor(Math.random() * 1000);
}

function detectPackageManager(projectDir: string): "bun" | "pnpm" | "yarn" | "npm" {
  if (fs.existsSync(path.join(projectDir, "bun.lockb")) || fs.existsSync(path.join(projectDir, "bun.lock"))) return "bun";
  if (fs.existsSync(path.join(projectDir, "pnpm-lock.yaml"))) return "pnpm";
  if (fs.existsSync(path.join(projectDir, "yarn.lock"))) return "yarn";
  return "npm";
}

function findProjectRoot(projectDir: string): string {
  // For monorepos, find the web/app that has next.config
  const nextConfigs = ["next.config.js", "next.config.ts", "next.config.mjs"];

  // Check root first
  for (const cfg of nextConfigs) {
    if (fs.existsSync(path.join(projectDir, cfg))) return projectDir;
  }

  // Check common monorepo patterns
  const searchDirs = ["apps/web", "apps/app", "apps/next", "apps/frontend", "packages/web", "packages/app"];
  for (const dir of searchDirs) {
    const fullDir = path.join(projectDir, dir);
    if (!fs.existsSync(fullDir)) continue;
    for (const cfg of nextConfigs) {
      if (fs.existsSync(path.join(fullDir, cfg))) return fullDir;
    }
  }

  // Search all immediate subdirectories of apps/ and packages/
  for (const parentDir of ["apps", "packages"]) {
    const parentPath = path.join(projectDir, parentDir);
    if (!fs.existsSync(parentPath)) continue;
    try {
      const entries = fs.readdirSync(parentPath, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const entryPath = path.join(parentPath, entry.name);
        for (const cfg of nextConfigs) {
          if (fs.existsSync(path.join(entryPath, cfg))) return entryPath;
        }
      }
    } catch { /* ignore */ }
  }

  // Check for package.json with "dev" script as fallback
  const pkgPath = path.join(projectDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
      if (pkg.scripts?.dev) return projectDir;
    } catch { /* ignore */ }
  }

  return projectDir;
}

function killDevServer() {
  if (devProcess) {
    try {
      // Kill process group
      process.kill(-devProcess.pid!, "SIGTERM");
    } catch {
      try { devProcess.kill("SIGTERM"); } catch { /* ignore */ }
    }
    devProcess = null;
  }
  currentPort = null;
}

function cleanupProjectDir() {
  if (currentProjectDir && fs.existsSync(currentProjectDir)) {
    try {
      fs.rmSync(currentProjectDir, { recursive: true, force: true });
    } catch { /* ignore */ }
    currentProjectDir = null;
  }
}

/**
 * POST /api/project/build
 * Receives project files, writes to temp dir, installs deps, starts dev server
 */
export async function POST(request: NextRequest) {
  try {
    const { files, projectName } = await request.json();

    if (!files || typeof files !== "object") {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    // Kill any existing dev server
    killDevServer();
    cleanupProjectDir();

    // Write files to temp directory
    const tmpDir = path.join(os.tmpdir(), `flow-canvas-${projectName}-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    currentProjectDir = tmpDir;

    for (const [filePath, content] of Object.entries(files)) {
      const fullPath = path.join(tmpDir, filePath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content as string, "utf-8");
    }

    // Find the actual project root (handles monorepos)
    const projectRoot = findProjectRoot(tmpDir);
    const pm = detectPackageManager(tmpDir);

    // Scan for environment variable references and create .env.local with placeholders
    createEnvPlaceholders(files, projectRoot);

    // Install dependencies
    const installCmd = pm === "bun" ? "bun" : pm === "pnpm" ? "pnpm" : pm === "yarn" ? "yarn" : "npm";
    const installArgs = pm === "bun" ? ["install", "--no-save"] : pm === "npm" ? ["install", "--legacy-peer-deps"] : ["install"];

    try {
      execSync(`${installCmd} ${installArgs.join(" ")}`, {
        cwd: projectRoot,
        stdio: "pipe",
        timeout: 120000, // 2 min timeout
        env: { ...process.env, NODE_ENV: "development" },
      });
    } catch (installErr) {
      // Try from monorepo root if workspace install failed
      if (projectRoot !== tmpDir) {
        try {
          execSync(`${installCmd} ${installArgs.join(" ")}`, {
            cwd: tmpDir,
            stdio: "pipe",
            timeout: 120000,
            env: { ...process.env, NODE_ENV: "development" },
          });
        } catch {
          const msg = installErr instanceof Error ? installErr.message.slice(0, 500) : "Unknown install error";
          return NextResponse.json({ error: `패키지 설치 실패: ${msg}` }, { status: 500 });
        }
      } else {
        const msg = installErr instanceof Error ? installErr.message.slice(0, 500) : "Unknown install error";
        return NextResponse.json({ error: `패키지 설치 실패: ${msg}` }, { status: 500 });
      }
    }

    // Start dev server
    const port = findAvailablePort();
    const devCmd = pm === "bun" ? "bun" : "npx";
    const devArgs = pm === "bun" ? ["run", "dev", "--port", String(port)] : ["next", "dev", "-p", String(port)];

    devProcess = spawn(devCmd, devArgs, {
      cwd: projectRoot,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(port),
        NEXT_TELEMETRY_DISABLED: "1",
      },
    });

    currentPort = port;

    // Wait for server to be ready (poll health)
    const ready = await waitForServer(port, 30000);

    if (!ready) {
      killDevServer();
      return NextResponse.json(
        { error: "Dev 서버 시작 실패. 프로젝트에 문제가 있을 수 있습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      port,
      projectRoot: projectRoot.replace(tmpDir, ""),
      packageManager: pm,
    });
  } catch (err) {
    killDevServer();
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/project/build
 * Stops dev server and cleans up
 */
export async function DELETE() {
  killDevServer();
  cleanupProjectDir();
  return NextResponse.json({ ok: true });
}

/**
 * GET /api/project/build
 * Returns current dev server status
 */
export async function GET() {
  return NextResponse.json({
    running: devProcess !== null && !devProcess.killed,
    port: currentPort,
    projectDir: currentProjectDir,
  });
}

/**
 * Scan project files for process.env.* references and create .env.local
 * with placeholder values so the app doesn't crash on startup.
 */
function createEnvPlaceholders(
  files: Record<string, string>,
  projectRoot: string
) {
  const envVars = new Set<string>();

  // Check if there's already an .env or .env.local in the files
  const existingEnv: string[] = [];
  for (const [filePath, content] of Object.entries(files)) {
    if (
      filePath.endsWith(".env") ||
      filePath.endsWith(".env.local") ||
      filePath.endsWith(".env.development") ||
      filePath.endsWith(".env.development.local")
    ) {
      existingEnv.push(content);
    }
  }

  // Scan all source files for env var references
  const envPattern = /process\.env\.([A-Z_][A-Z0-9_]*)/g;
  for (const [filePath, content] of Object.entries(files)) {
    // Only scan source files
    if (
      !filePath.endsWith(".ts") &&
      !filePath.endsWith(".tsx") &&
      !filePath.endsWith(".js") &&
      !filePath.endsWith(".jsx") &&
      !filePath.endsWith(".mjs")
    )
      continue;
    let match;
    while ((match = envPattern.exec(content)) !== null) {
      envVars.add(match[1]);
    }
  }

  if (envVars.size === 0) return;

  // Parse existing env files to avoid overwriting real values
  const existingKeys = new Set<string>();
  for (const envContent of existingEnv) {
    for (const line of envContent.split("\n")) {
      const m = line.match(/^([A-Z_][A-Z0-9_]*)=/);
      if (m) existingKeys.add(m[1]);
    }
  }

  // Generate .env.local with placeholders for missing vars
  const lines: string[] = [
    "# Auto-generated by Flow Canvas for preview",
    "# Replace with real values if the preview shows errors",
    "",
  ];

  for (const varName of Array.from(envVars).sort()) {
    if (existingKeys.has(varName)) continue;
    // Provide sensible placeholder values based on common patterns
    let placeholder = "placeholder";
    if (varName.includes("URL") || varName.includes("ENDPOINT")) {
      placeholder = "https://placeholder.example.com";
    } else if (varName.includes("KEY") || varName.includes("SECRET") || varName.includes("TOKEN")) {
      placeholder = "placeholder_key";
    } else if (varName.includes("ID")) {
      placeholder = "placeholder_id";
    } else if (varName.includes("PORT")) {
      placeholder = "3000";
    } else if (varName === "NODE_ENV") {
      placeholder = "development";
    }
    lines.push(`${varName}=${placeholder}`);
  }

  if (lines.length <= 3) return; // No new vars to add

  // Write .env.local (won't overwrite existing values)
  const envLocalPath = path.join(projectRoot, ".env.local");
  const existingEnvLocal = fs.existsSync(envLocalPath)
    ? fs.readFileSync(envLocalPath, "utf-8")
    : "";

  fs.writeFileSync(
    envLocalPath,
    existingEnvLocal
      ? existingEnvLocal + "\n" + lines.join("\n") + "\n"
      : lines.join("\n") + "\n",
    "utf-8"
  );
}

async function waitForServer(port: number, timeoutMs: number): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://localhost:${port}`, {
        method: "HEAD",
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok || res.status === 404 || res.status === 302 || res.status === 307) {
        return true;
      }
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}
