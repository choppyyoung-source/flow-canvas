"use client";

import { useState, useCallback } from "react";
import { useProjectStore } from "@/store/project-store";
import { generateSpecDocument } from "@/lib/spec-generator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  AlertCircle,
  Key,
} from "lucide-react";

interface DiffResult {
  pageRoute: string;
  filePath: string;
  original: string;
  modified: string;
  summary: string;
}

export function AiModal() {
  const { project, annotations, isAiModalOpen, setAiModalOpen } =
    useProjectStore();
  const [apiKey, setApiKey] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<DiffResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedDiff, setSelectedDiff] = useState<DiffResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = useCallback(async () => {
    if (!project || !apiKey.trim()) return;

    setIsGenerating(true);
    setError(null);
    setResults([]);

    try {
      const spec = generateSpecDocument(project, annotations, "markdown");

      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey: apiKey.trim(),
          spec,
          pages: project.pages.map((p) => ({
            route: p.route,
            filePath: p.filePath,
            code: p.code,
          })),
          annotations: annotations.map((a) => ({
            pageId: a.pageId,
            type: a.type,
            priority: a.priority,
            comment: a.comment,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setResults(data.results || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setIsGenerating(false);
    }
  }, [project, apiKey, annotations]);

  const handleCopyAll = useCallback(async () => {
    const output = results
      .map(
        (r) =>
          `// === ${r.filePath} ===\n// ${r.summary}\n\n${r.modified}`
      )
      .join("\n\n---\n\n");
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [results]);

  // Also allow using spec-only mode without API key
  const handleCopySpec = useCallback(async () => {
    if (!project) return;
    const spec = generateSpecDocument(project, annotations, "markdown");
    const prompt = `You are an expert React/Next.js developer. I have a project called "${project.name}" that uses ${project.framework}.

Here is the full specification with annotations describing what needs to be changed:

${spec}

Please implement ALL the changes described in the annotations. For each page that has annotations, output the complete modified source code. Focus on the P0 (Critical) items first, then P1, then P2.

Output each modified file as:
\`\`\`tsx
// filepath: [original file path]
[complete modified code]
\`\`\``;

    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [project, annotations]);

  if (!project) return null;

  return (
    <Dialog open={isAiModalOpen} onOpenChange={setAiModalOpen}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            AI Implementation
          </DialogTitle>
        </DialogHeader>

        {/* Stats */}
        <div className="flex gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs">
            {project.pages.length} pages
          </Badge>
          <Badge variant="outline" className="text-xs">
            {annotations.length} annotations
          </Badge>
          <Badge variant="outline" className="text-xs text-destructive border-destructive/50">
            {annotations.filter((a) => a.priority === "P0").length} critical
          </Badge>
        </div>

        {results.length === 0 ? (
          <>
            {/* Option 1: Copy prompt for Claude Code */}
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-xs">
                  Option 1
                </Badge>
                <span className="text-sm font-medium">
                  Copy prompt for Claude Code
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Copy a pre-built prompt with your full spec + annotations. Paste
                it into Claude Code, Cursor, or any AI IDE to implement changes.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={handleCopySpec}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied!" : "Copy AI Prompt"}
              </Button>
            </div>

            {/* Option 2: Direct API call */}
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-xs">
                  Option 2
                </Badge>
                <span className="text-sm font-medium">
                  Generate with Claude API
                </span>
                <Badge variant="outline" className="text-[10px]">
                  Experimental
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Enter your Anthropic API key to directly generate modified code.
                The key is only used client-side and never stored.
              </p>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 bg-background border rounded-md px-3">
                  <Key className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <input
                    type="password"
                    className="flex-1 text-sm py-2 bg-transparent outline-none"
                    placeholder="sk-ant-..."
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  className="gap-1.5 text-xs shrink-0"
                  onClick={handleGenerate}
                  disabled={isGenerating || !apiKey.trim()}
                >
                  {isGenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {isGenerating ? "Generating..." : "Generate"}
                </Button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Results */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {results.length} files modified
              </span>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={handleCopyAll}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied!" : "Copy All"}
              </Button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {results.map((r) => (
                <button
                  key={r.filePath}
                  className={`text-xs px-3 py-1.5 rounded-full border whitespace-nowrap transition-colors ${
                    selectedDiff?.filePath === r.filePath
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-accent"
                  }`}
                  onClick={() => setSelectedDiff(r)}
                >
                  {r.pageRoute}
                </button>
              ))}
            </div>

            {selectedDiff && (
              <ScrollArea className="flex-1 min-h-0">
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-muted-foreground font-mono">
                      {selectedDiff.filePath}
                    </p>
                    <p className="text-xs mt-1">{selectedDiff.summary}</p>
                  </div>
                  <pre className="text-xs font-mono bg-muted p-3 rounded-lg overflow-auto max-h-[400px] whitespace-pre-wrap">
                    {selectedDiff.modified}
                  </pre>
                </div>
              </ScrollArea>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => {
                setResults([]);
                setSelectedDiff(null);
              }}
            >
              Back
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
