"use client";

import { useState, useEffect } from "react";
import { useProjectStore } from "@/store/project-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  GitBranch,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Key,
} from "lucide-react";

interface RepoInfo {
  fullName: string;
  defaultBranch: string;
  private: boolean;
}

interface UserInfo {
  login: string;
  avatar: string;
}

export function PublishModal() {
  const { project, isPublishModalOpen, setPublishModalOpen, annotations, styleOverrides, tokenOverrides, imageReplacements, clearImageReplacements } =
    useProjectStore();

  const [token, setToken] = useState("");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [repos, setRepos] = useState<RepoInfo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState("");
  const [branch, setBranch] = useState("main");
  const [commitMsg, setCommitMsg] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    commitSha: string;
    commitUrl: string;
  } | null>(null);

  // Load saved token from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("gh-token");
    if (saved) {
      setToken(saved);
      verifyToken(saved);
    }
  }, []);

  // Set default commit message
  useEffect(() => {
    if (project && !commitMsg) {
      const count = annotations.length;
      setCommitMsg(
        `design: update from Flow Canvas${count > 0 ? ` (${count} annotations)` : ""}`
      );
    }
  }, [project, annotations.length, commitMsg]);

  async function verifyToken(t: string) {
    setIsVerifying(true);
    setError(null);
    try {
      const res = await fetch(`/api/publish?token=${encodeURIComponent(t)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUser(data.user);
      setRepos(data.repos);
      localStorage.setItem("gh-token", t);
      if (data.repos.length > 0 && !selectedRepo) {
        setSelectedRepo(data.repos[0].fullName);
        setBranch(data.repos[0].defaultBranch);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid token");
      setUser(null);
      setRepos([]);
    } finally {
      setIsVerifying(false);
    }
  }

  async function handlePublish() {
    if (!project || !selectedRepo || !token) return;
    setIsPublishing(true);
    setError(null);
    setResult(null);

    const [owner, repo] = selectedRepo.split("/");

    // Build token override CSS (design system changes — colors, typography, spacing, radius)
    const hasTokenOverrides = Object.keys(tokenOverrides).length > 0;
    let tokenCss = "";
    if (hasTokenOverrides) {
      const declarations = Object.entries(tokenOverrides)
        .map(([name, value]) => {
          const varName = name.startsWith("--") ? name : `--${name}`;
          return `  ${varName}: ${value} !important;`;
        })
        .join("\n");
      tokenCss = `:root {\n${declarations}\n}`;
    }

    // Build files to publish — inject style overrides + token overrides + image src rewrites
    const files: { path: string; content: string; encoding?: "utf-8" | "base64" }[] = project.pages.map((page) => {
      let code = page.code;

      // Collect all CSS blocks to inject
      const cssBlocks: string[] = [];

      // 1. Design token overrides (CSS variables)
      if (tokenCss) {
        cssBlocks.push(tokenCss);
      }

      // 2. Element style overrides (per-selector)
      const pageOverrides = styleOverrides[page.id];
      if (pageOverrides && Object.keys(pageOverrides).length > 0) {
        const selectorRules = Object.entries(pageOverrides)
          .map(([selector, props]) => {
            const declarations = Object.entries(props)
              .map(([prop, val]) => {
                const cssProp = prop.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
                return `  ${cssProp}: ${val} !important;`;
              })
              .join("\n");
            return `${selector} {\n${declarations}\n}`;
          })
          .join("\n\n");
        cssBlocks.push(selectorRules);
      }

      // Inject combined style block
      if (cssBlocks.length > 0) {
        const allCss = cssBlocks.join("\n\n");
        const styleBlock = `\n{/* Flow Canvas design overrides */}\n<style dangerouslySetInnerHTML={{ __html: \`${allCss}\` }} />\n`;
        const lastCloseIdx = code.lastIndexOf("</");
        if (lastCloseIdx !== -1) {
          code = code.slice(0, lastCloseIdx) + styleBlock + code.slice(lastCloseIdx);
        }
      }
      // Rewrite image src paths for replaced images
      const pageImageReplacements = imageReplacements[page.id];
      if (pageImageReplacements) {
        for (const replacement of Object.values(pageImageReplacements)) {
          const newSrc = "/" + replacement.newFilePath.replace(/^public\//, "");
          code = code.replaceAll(replacement.originalSrc, newSrc);
        }
      }
      return { path: page.filePath, content: code };
    });

    // Collect image files to upload
    for (const selectors of Object.values(imageReplacements)) {
      for (const replacement of Object.values(selectors)) {
        // Strip data URL prefix to get raw base64
        const base64Content = replacement.base64Data.split(",")[1] || replacement.base64Data;
        files.push({
          path: replacement.newFilePath,
          content: base64Content,
          encoding: "base64",
        });
      }
    }

    const imageCount = Object.values(imageReplacements).reduce(
      (acc, selectors) => acc + Object.keys(selectors).length, 0
    );

    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          owner,
          repo,
          branch,
          files,
          commitMessage: commitMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      if (imageCount > 0) clearImageReplacements();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setIsPublishing(false);
    }
  }

  function handleDisconnect() {
    localStorage.removeItem("gh-token");
    setToken("");
    setUser(null);
    setRepos([]);
    setResult(null);
  }

  if (!project) return null;

  return (
    <Dialog open={isPublishModalOpen} onOpenChange={setPublishModalOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Publish to GitHub
          </DialogTitle>
        </DialogHeader>

        {/* Success state */}
        {result && (
          <div className="space-y-4">
            <div className="flex flex-col items-center py-6 space-y-3">
              <CheckCircle2 className="h-12 w-12 text-[#27a644]" />
              <p className="font-semibold">Published successfully!</p>
              <code className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
                {result.commitSha.slice(0, 7)}
              </code>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setResult(null)}
              >
                Done
              </Button>
              <Button
                className="flex-1 gap-1.5"
                onClick={() => window.open(result.commitUrl, "_blank")}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Commit
              </Button>
            </div>
          </div>
        )}

        {/* Main form */}
        {!result && (
          <div className="space-y-4">
            {/* Step 1: Token */}
            {!user ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[12px] font-[510] flex items-center gap-1.5 text-foreground">
                    <Key className="h-3 w-3" />
                    GitHub Access Token
                  </label>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    GitHub Settings &rarr; Developer settings &rarr; Personal access tokens &rarr; Generate new token. &quot;repo&quot; scope only.
                  </p>
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && token.trim())
                        verifyToken(token.trim());
                    }}
                    placeholder="ghp_xxxxxxxxxxxx"
                    className="w-full text-[13px] bg-[rgba(255,255,255,0.02)] px-3 py-2 rounded-md border border-[rgba(255,255,255,0.08)] outline-none focus:ring-1 focus:ring-ring font-mono"
                  />
                </div>
                <Button
                  className="w-full gap-2"
                  disabled={!token.trim() || isVerifying}
                  onClick={() => verifyToken(token.trim())}
                >
                  {isVerifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GitBranch className="h-4 w-4" />
                  )}
                  Connect
                </Button>
              </div>
            ) : (
              <>
                {/* Connected user */}
                <div className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={user.avatar}
                      alt=""
                      className="w-6 h-6 rounded-full"
                    />
                    <span className="text-sm font-medium">{user.login}</span>
                    <Badge
                      variant="outline"
                      className="text-[10px] text-[#27a644] border-[#27a644]"
                    >
                      Connected
                    </Badge>
                  </div>
                  <button
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                    onClick={handleDisconnect}
                  >
                    Disconnect
                  </button>
                </div>

                {/* Step 2: Repo selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Repository</label>
                  <select
                    className="w-full text-sm bg-muted px-3 py-2 rounded-lg border border-input outline-none"
                    value={selectedRepo}
                    onChange={(e) => {
                      setSelectedRepo(e.target.value);
                      const r = repos.find(
                        (r) => r.fullName === e.target.value
                      );
                      if (r) setBranch(r.defaultBranch);
                    }}
                  >
                    {repos.map((r) => (
                      <option key={r.fullName} value={r.fullName}>
                        {r.private ? "🔒 " : ""}
                        {r.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Branch */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Branch</label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full text-sm bg-muted px-3 py-2 rounded-lg border border-input outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Commit message */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Commit message</label>
                  <input
                    type="text"
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    className="w-full text-sm bg-muted px-3 py-2 rounded-lg border border-input outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Files summary */}
                <div className="bg-muted/50 rounded-lg px-3 py-2 space-y-1">
                  <p className="text-xs font-medium">
                    {project.pages.length} files to publish
                  </p>
                  {project.pages.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
                    >
                      <span className="font-mono">{p.filePath}</span>
                    </div>
                  ))}
                  {Object.keys(tokenOverrides).length > 0 && (
                    <p className="text-[11px] text-primary mt-1">
                      + {Object.keys(tokenOverrides).length} design token{Object.keys(tokenOverrides).length > 1 ? "s" : ""} modified
                    </p>
                  )}
                  {Object.values(imageReplacements).some((s) => Object.keys(s).length > 0) && (
                    <p className="text-[11px] text-primary mt-1">
                      + {Object.values(imageReplacements).reduce((a, s) => a + Object.keys(s).length, 0)} image{Object.values(imageReplacements).reduce((a, s) => a + Object.keys(s).length, 0) > 1 ? "s" : ""} to upload
                    </p>
                  )}
                </div>

                {/* Publish button */}
                <Button
                  className="w-full gap-2"
                  disabled={isPublishing || !selectedRepo}
                  onClick={handlePublish}
                >
                  {isPublishing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GitBranch className="h-4 w-4" />
                  )}
                  {isPublishing ? "Publishing..." : "Publish"}
                </Button>
              </>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <p className="text-xs">{error}</p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
