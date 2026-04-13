"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProjectStore } from "@/store/project-store";
import {
  Upload,
  Link2,
  Loader2,
  Plus,
  CheckCircle2,
  Search,
  Lock,
  Globe,
  Star,
  ChevronRight,
} from "lucide-react";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/* Language color dots — matches GitHub's language colors */
const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572a5",
  Rust: "#dea584",
  Go: "#00add8",
  Java: "#b07219",
  Ruby: "#701516",
  CSS: "#563d7c",
  HTML: "#e34c26",
  Swift: "#f05138",
  Kotlin: "#a97bff",
  Dart: "#00b4ab",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  PHP: "#4f5d95",
  "C#": "#178600",
  "C++": "#f34b7d",
  C: "#555555",
  Shell: "#89e051",
  Lua: "#000080",
  Scala: "#c22d40",
  Elixir: "#6e4a7e",
};

interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  private: boolean;
  url: string;
  language: string | null;
  stars: number;
  updatedAt: string;
  owner: { login: string; avatar: string };
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function ImportDialog() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [hasToken, setHasToken] = useState(false);
  const { setProject, setLoading, setError, isLoading, project } = useProjectStore();

  // Repo browser state
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [patInput, setPatInput] = useState("");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [ghUser, setGhUser] = useState<string | null>(null);

  // Check for saved token on mount / dialog open
  useEffect(() => {
    const saved = localStorage.getItem("gh-token");
    setHasToken(!!saved);
  }, [open]);

  // Validate token when dialog opens
  useEffect(() => {
    if (!open || !hasToken) return;
    const saved = localStorage.getItem("gh-token");
    if (!saved) return;
    let cancelled = false;
    fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${saved}`, Accept: "application/vnd.github+json" },
    })
      .then((r) => {
        if (!r.ok) {
          if (!cancelled) {
            localStorage.removeItem("gh-token");
            setHasToken(false);
            setGhUser(null);
          }
          return null;
        }
        return r.json();
      })
      .then((data) => {
        if (!cancelled && data?.login) {
          setGhUser(data.login);
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem("gh-token");
          setHasToken(false);
          setGhUser(null);
        }
      });
    return () => { cancelled = true; };
  }, [open, hasToken]);

  const saveToken = useCallback((t: string) => {
    if (t.trim()) {
      localStorage.setItem("gh-token", t.trim());
      setHasToken(true);
    } else {
      localStorage.removeItem("gh-token");
      setHasToken(false);
      setGhUser(null);
    }
  }, []);

  // Fetch repos when connected & dialog opens
  const fetchRepos = useCallback(
    async (query = "") => {
      const token = localStorage.getItem("gh-token");
      if (!token) return;
      setReposLoading(true);
      try {
        const params = new URLSearchParams();
        if (query) params.set("q", query);
        const res = await fetch(`/api/github/repos?${params.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.repos) setRepos(data.repos);
      } catch {
        // silently fail
      } finally {
        setReposLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (open && hasToken) {
      fetchRepos();
    }
    if (!open) {
      setRepos([]);
      setSearchQuery("");
      setSelectedRepo(null);
    }
  }, [open, hasToken, fetchRepos]);

  // Debounced search
  const handleSearch = useCallback(
    (value: string) => {
      setSearchQuery(value);
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      searchTimerRef.current = setTimeout(() => {
        fetchRepos(value);
      }, 300);
    },
    [fetchRepos]
  );

  const handleImportRepo = useCallback(
    async (repo: GitHubRepo) => {
      setSelectedRepo(repo);
      setLoading(true);
      try {
        const savedToken = localStorage.getItem("gh-token") || undefined;
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: repo.url, token: savedToken }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setProject(data);
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Import failed");
      } finally {
        setLoading(false);
        setSelectedRepo(null);
      }
    },
    [setProject, setLoading, setError]
  );

  const handleGitHub = useCallback(async () => {
    if (!url.trim()) return;
    setLoading(true);
    try {
      const savedToken = localStorage.getItem("gh-token") || undefined;
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), token: savedToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setProject(data);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }, [url, setProject, setLoading, setError]);

  const handleZip = useCallback(
    async (file: File) => {
      setLoading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setProject(data);
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Import failed");
      } finally {
        setLoading(false);
      }
    },
    [setProject, setLoading, setError]
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {project ? (
          <Button variant="ghost" size="sm" className="gap-1.5 text-[11px] h-7 px-2">
            <Plus className="h-3 w-3" />
            New
          </Button>
        ) : (
          <Button variant="default" size="sm" className="gap-1.5 text-[12px] h-8 px-4">
            <Upload className="h-3.5 w-3.5" />
            Import
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px] p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-[14px] font-[590]">Import Project</DialogTitle>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Bring in your project to start designing.
          </p>
        </DialogHeader>
        <Tabs defaultValue="github" className="flex flex-col">
          <div className="px-5">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="github" className="gap-1.5 text-[11px]">
                <GitHubIcon className="h-3 w-3" />
                GitHub
              </TabsTrigger>
              <TabsTrigger value="url" className="gap-1.5 text-[11px]">
                <Link2 className="h-3 w-3" />
                URL
              </TabsTrigger>
              <TabsTrigger value="file" className="gap-1.5 text-[11px]">
                <Upload className="h-3 w-3" />
                ZIP
              </TabsTrigger>
            </TabsList>
          </div>

          {/* === GitHub Tab === */}
          <TabsContent value="github" className="mt-0 flex flex-col">
            {!hasToken ? (
              /* Not connected — show login */
              <div className="px-5 py-6 flex flex-col items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] flex items-center justify-center">
                  <GitHubIcon className="h-6 w-6 text-muted-foreground" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-[13px] font-[510]">Connect GitHub</p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed max-w-[260px]">
                    Sign in to browse your repositories and import projects directly.
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="gap-2 text-[12px] px-6"
                  onClick={() => {
                    window.location.href = "/api/auth/github";
                  }}
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                  Login with GitHub
                </Button>

                {/* PAT fallback */}
                <div className="w-full space-y-2 pt-2 border-t border-[rgba(255,255,255,0.06)]">
                  <p className="text-[10px] text-[#62666d] text-center">
                    Organization private repo? Use a Personal Access Token
                  </p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="ghp_xxxx..."
                      value={patInput}
                      onChange={(e) => setPatInput(e.target.value)}
                      className="h-7 text-[11px] bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.06)] font-mono"
                      type="password"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[10px] px-3 shrink-0"
                      disabled={!patInput.trim()}
                      onClick={() => {
                        saveToken(patInput.trim());
                        setPatInput("");
                      }}
                    >
                      Connect
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* Connected — show repo browser */
              <div className="flex flex-col">
                {/* Connection status + search */}
                <div className="px-4 py-2.5 border-b border-[rgba(255,255,255,0.06)] flex items-center gap-2">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <CheckCircle2 className="h-3 w-3 text-[#27a644]" />
                    <span className="text-[10px] font-[510] text-muted-foreground">
                      {ghUser ? `@${ghUser}` : "Connected"}
                    </span>
                  </div>
                  <div className="flex-1 relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#62666d]" />
                    <Input
                      placeholder="Search repositories..."
                      value={searchQuery}
                      onChange={(e) => handleSearch(e.target.value)}
                      className="h-7 pl-7 text-[11px] bg-[rgba(255,255,255,0.03)] border-[rgba(255,255,255,0.06)]"
                    />
                  </div>
                  <button
                    className="text-[10px] text-[#62666d] hover:text-muted-foreground transition-colors shrink-0"
                    onClick={() => saveToken("")}
                  >
                    Disconnect
                  </button>
                </div>

                {/* Repo list */}
                <div className="h-[320px] overflow-y-auto">
                  {reposLoading && repos.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Loading repositories...
                      </div>
                    </div>
                  ) : repos.length === 0 ? (
                    <div className="flex items-center justify-center h-full">
                      <p className="text-[12px] text-[#62666d]">No repositories found</p>
                    </div>
                  ) : (
                    <div className="py-1">
                      {repos.map((repo) => {
                        const isImporting = selectedRepo?.id === repo.id && isLoading;
                        return (
                          <button
                            key={repo.id}
                            className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-[rgba(255,255,255,0.03)] transition-colors text-left group disabled:opacity-50"
                            onClick={() => handleImportRepo(repo)}
                            disabled={isLoading}
                          >
                            {/* Owner avatar */}
                            <img
                              src={repo.owner.avatar}
                              alt=""
                              className="w-7 h-7 rounded-md border border-[rgba(255,255,255,0.06)] shrink-0"
                            />
                            {/* Repo info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-[#8a8f98] font-[450]">
                                  {repo.owner.login}
                                </span>
                                <span className="text-[11px] text-[#62666d]">/</span>
                                <span className="text-[12px] font-[510] text-[#f7f8f8] truncate">
                                  {repo.name}
                                </span>
                                {repo.private ? (
                                  <Lock className="h-2.5 w-2.5 text-[#62666d] shrink-0" />
                                ) : (
                                  <Globe className="h-2.5 w-2.5 text-[#62666d] shrink-0" />
                                )}
                              </div>
                              {repo.description && (
                                <p className="text-[10px] text-[#62666d] truncate mt-0.5 max-w-[300px]">
                                  {repo.description}
                                </p>
                              )}
                              <div className="flex items-center gap-3 mt-1">
                                {repo.language && (
                                  <span className="flex items-center gap-1 text-[10px] text-[#8a8f98]">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{
                                        backgroundColor:
                                          LANG_COLORS[repo.language] || "#8a8f98",
                                      }}
                                    />
                                    {repo.language}
                                  </span>
                                )}
                                {repo.stars > 0 && (
                                  <span className="flex items-center gap-0.5 text-[10px] text-[#8a8f98]">
                                    <Star className="h-2.5 w-2.5" />
                                    {repo.stars}
                                  </span>
                                )}
                                <span className="text-[10px] text-[#62666d]">
                                  {timeAgo(repo.updatedAt)}
                                </span>
                              </div>
                            </div>
                            {/* Import arrow / loading */}
                            <div className="shrink-0">
                              {isImporting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7170ff]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 text-[#62666d] opacity-0 group-hover:opacity-100 transition-opacity" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* === URL Tab === */}
          <TabsContent value="url" className="mt-0 px-5 py-4 space-y-4">
            {hasToken ? (
              <div className="flex items-center justify-between bg-[rgba(255,255,255,0.03)] rounded-md border border-[rgba(255,255,255,0.08)] px-3 py-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#27a644]" />
                  <span className="text-[12px] font-[510]">
                    {ghUser ? `@${ghUser} connected` : "GitHub connected"}
                  </span>
                </div>
                <button
                  className="text-[10px] text-muted-foreground hover:text-foreground"
                  onClick={() => saveToken("")}
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full gap-2 text-[12px]"
                  onClick={() => {
                    window.location.href = "/api/auth/github";
                  }}
                >
                  <GitHubIcon className="h-4 w-4" />
                  Login with GitHub
                </Button>
                <p className="text-[10px] text-muted-foreground text-center">
                  Connect to import private repos. Public repos work without login.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[12px] font-[510] text-muted-foreground">
                GitHub repository URL
              </label>
              <Input
                placeholder="https://github.com/user/repo"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleGitHub()}
                className="text-[13px]"
              />
            </div>
            <Button
              onClick={handleGitHub}
              disabled={isLoading || !url.trim()}
              className="w-full gap-2 text-[12px]"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              {isLoading ? "Importing..." : "Import"}
            </Button>
          </TabsContent>

          {/* === ZIP Tab === */}
          <TabsContent value="file" className="mt-0 px-5 py-4 space-y-4">
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-[rgba(255,255,255,0.1)] p-8 transition-colors hover:border-[rgba(255,255,255,0.2)] hover:bg-[rgba(255,255,255,0.01)]">
              <div className="w-10 h-10 rounded-xl bg-[rgba(255,255,255,0.04)] flex items-center justify-center">
                <Upload className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-[13px] font-[510] text-foreground">Drop a ZIP file here</p>
                <p className="text-[11px] text-muted-foreground">or click to browse</p>
              </div>
              <Input
                type="file"
                accept=".zip"
                className="max-w-[200px] text-[11px]"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleZip(file);
                }}
              />
            </div>
            {isLoading && (
              <div className="flex items-center justify-center gap-2 text-[12px] text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Importing...
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
