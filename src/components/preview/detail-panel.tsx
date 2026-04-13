"use client";

import { useProjectStore } from "@/store/project-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { X, FileCode, Link2, Layers } from "lucide-react";

export function DetailPanel() {
  const { selectedPage, selectPage } = useProjectStore();

  if (!selectedPage) return null;

  return (
    <div className="w-[400px] border-l border-[rgba(255,255,255,0.05)] bg-card flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(255,255,255,0.05)]">
        <div className="flex items-center gap-2">
          <FileCode className="h-4 w-4 text-primary" />
          <span className="font-semibold text-sm">{selectedPage.route}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => selectPage(null)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-5">
          {/* File path */}
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-1.5">
              File Path
            </p>
            <p className="text-sm font-mono bg-muted px-2 py-1 rounded">
              {selectedPage.filePath}
            </p>
          </div>

          <Separator />

          {/* Components */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Layers className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Components ({selectedPage.components.length})
              </p>
            </div>
            {selectedPage.components.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedPage.components.map((comp) => (
                  <Badge key={comp} variant="secondary" className="text-xs">
                    {comp}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No components detected
              </p>
            )}
          </div>

          <Separator />

          {/* Navigation links */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Links ({selectedPage.links.length})
              </p>
            </div>
            {selectedPage.links.length > 0 ? (
              <div className="space-y-1">
                {selectedPage.links.map((link) => (
                  <div
                    key={link}
                    className="text-sm font-mono bg-muted px-2 py-1 rounded"
                  >
                    {link}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No navigation links detected
              </p>
            )}
          </div>

          <Separator />

          {/* Source code */}
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium mb-2">
              Source Code
            </p>
            <pre className="text-xs font-mono bg-muted p-3 rounded-lg overflow-x-auto whitespace-pre-wrap max-h-[500px] overflow-y-auto">
              {selectedPage.code}
            </pre>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
