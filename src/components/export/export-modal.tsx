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
import {
  FileText,
  Copy,
  Download,
  Check,
  FileJson,
} from "lucide-react";

export function ExportModal() {
  const { project, annotations, isExportModalOpen, setExportModalOpen } =
    useProjectStore();
  const [format, setFormat] = useState<"markdown" | "json">("markdown");
  const [copied, setCopied] = useState(false);

  const spec = project
    ? generateSpecDocument(project, annotations, format)
    : "";

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(spec);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [spec]);

  const handleDownload = useCallback(() => {
    const ext = format === "markdown" ? "md" : "json";
    const mimeType =
      format === "markdown" ? "text/markdown" : "application/json";
    const blob = new Blob([spec], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project?.name || "spec"}-spec.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [spec, format, project?.name]);

  if (!project) return null;

  const designAnns = annotations.filter((a) => a.type === "design").length;
  const behaviorAnns = annotations.filter((a) => a.type === "behavior").length;
  const dataAnns = annotations.filter((a) => a.type === "data").length;
  const flowAnns = annotations.filter((a) => a.type === "flow").length;

  return (
    <Dialog open={isExportModalOpen} onOpenChange={setExportModalOpen}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Export AI Spec
          </DialogTitle>
        </DialogHeader>

        {/* Summary */}
        <div className="grid grid-cols-4 gap-2">
          <div className="bg-muted rounded-lg p-2 text-center">
            <p className="text-lg font-bold">{project.pages.length}</p>
            <p className="text-[10px] text-muted-foreground">Pages</p>
          </div>
          <div className="bg-muted rounded-lg p-2 text-center">
            <p className="text-lg font-bold">{annotations.length}</p>
            <p className="text-[10px] text-muted-foreground">Annotations</p>
          </div>
          <div className="bg-muted rounded-lg p-2 text-center">
            <p className="text-lg font-bold">
              {project.designSystem.colors.length}
            </p>
            <p className="text-[10px] text-muted-foreground">Design Tokens</p>
          </div>
          <div className="bg-muted rounded-lg p-2 text-center">
            <p className="text-lg font-bold">
              {project.pages.reduce((sum, p) => sum + p.links.length, 0)}
            </p>
            <p className="text-[10px] text-muted-foreground">Flow Links</p>
          </div>
        </div>

        {/* Annotation breakdown */}
        {annotations.length > 0 && (
          <div className="flex gap-2">
            {designAnns > 0 && (
              <Badge
                className="text-[10px] text-white"
                style={{ backgroundColor: "#5e6ad2" }}
              >
                {designAnns} Design
              </Badge>
            )}
            {behaviorAnns > 0 && (
              <Badge
                className="text-[10px] text-white"
                style={{ backgroundColor: "#7170ff" }}
              >
                {behaviorAnns} Behavior
              </Badge>
            )}
            {dataAnns > 0 && (
              <Badge
                className="text-[10px] text-white"
                style={{ backgroundColor: "#27a644" }}
              >
                {dataAnns} Data
              </Badge>
            )}
            {flowAnns > 0 && (
              <Badge
                className="text-[10px] text-white"
                style={{ backgroundColor: "#7a7fad" }}
              >
                {flowAnns} Flow
              </Badge>
            )}
          </div>
        )}

        {/* Format selector */}
        <div className="flex gap-2">
          <Button
            variant={format === "markdown" ? "secondary" : "ghost"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setFormat("markdown")}
          >
            <FileText className="h-3.5 w-3.5" />
            Markdown
          </Button>
          <Button
            variant={format === "json" ? "secondary" : "ghost"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setFormat("json")}
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </Button>
        </div>

        {/* Preview */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <pre className="text-xs font-mono bg-muted p-3 rounded-lg overflow-auto h-full max-h-[400px] whitespace-pre-wrap">
            {spec}
          </pre>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied!" : "Copy to Clipboard"}
          </Button>
          <Button
            size="sm"
            className="gap-1.5 text-xs"
            onClick={handleDownload}
          >
            <Download className="h-3.5 w-3.5" />
            Download .{format === "markdown" ? "md" : "json"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
