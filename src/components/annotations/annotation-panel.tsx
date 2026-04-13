"use client";

import { useState } from "react";
import { useProjectStore } from "@/store/project-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ANNOTATION_TYPE_CONFIG,
  PRIORITY_CONFIG,
  type Annotation,
  type AnnotationType,
  type AnnotationPriority,
} from "@/lib/types";
import {
  MessageSquare,
  X,
  Trash2,
  Paintbrush,
  Zap,
  Database,
  ArrowRight,
  Filter,
} from "lucide-react";

const TYPE_ICONS: Record<AnnotationType, React.ReactNode> = {
  design: <Paintbrush className="h-3 w-3" />,
  behavior: <Zap className="h-3 w-3" />,
  data: <Database className="h-3 w-3" />,
  flow: <ArrowRight className="h-3 w-3" />,
};

function AnnotationItem({
  annotation,
  isSelected,
  onSelect,
  onDelete,
}: {
  annotation: Annotation;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const typeConfig = ANNOTATION_TYPE_CONFIG[annotation.type];
  const priorityConfig = PRIORITY_CONFIG[annotation.priority];

  return (
    <div
      className={`p-3 rounded-lg border cursor-pointer transition-all hover:bg-accent/50 ${
        isSelected ? "ring-2 ring-primary bg-accent/30" : ""
      }`}
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: typeConfig.color }}
          >
            {TYPE_ICONS[annotation.type]}
          </div>
          <Badge
            variant="outline"
            className="text-[10px] px-1 py-0"
            style={{ borderColor: priorityConfig.color, color: priorityConfig.color }}
          >
            {annotation.priority}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-5 shrink-0 opacity-0 group-hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>
      <p className="text-xs mt-1.5 line-clamp-2">{annotation.comment}</p>
      <div className="flex items-center gap-2 mt-1.5">
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
          {annotation.pageId}
        </Badge>
        <span className="text-[10px] text-muted-foreground">
          {typeConfig.label}
        </span>
      </div>
    </div>
  );
}

export function AnnotationPanel() {
  const {
    annotations,
    isAnnotationPanelOpen,
    toggleAnnotationPanel,
    selectedAnnotation,
    selectAnnotation,
    deleteAnnotation,
    project,
    openPreview,
  } = useProjectStore();

  const [filterType, setFilterType] = useState<AnnotationType | "all">("all");
  const [filterPage, setFilterPage] = useState<string | "all">("all");

  if (!isAnnotationPanelOpen || !project) return null;

  const filtered = annotations.filter((a) => {
    if (filterType !== "all" && a.type !== filterType) return false;
    if (filterPage !== "all" && a.pageId !== filterPage) return false;
    return true;
  });

  // Group by priority
  const byPriority = {
    P0: filtered.filter((a) => a.priority === "P0"),
    P1: filtered.filter((a) => a.priority === "P1"),
    P2: filtered.filter((a) => a.priority === "P2"),
  };

  return (
    <div className="w-[320px] border-l border-[rgba(255,255,255,0.05)] bg-card flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-[rgba(255,255,255,0.05)]">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          <span className="font-[590] text-[13px]">Notes</span>
          <span className="text-[10px] font-[510] text-muted-foreground bg-[rgba(255,255,255,0.05)] px-1.5 py-0.5 rounded-full">
            {annotations.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={toggleAnnotationPanel}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Filters */}
      <div className="px-3 py-2 border-b border-[rgba(255,255,255,0.05)] space-y-2">
        <div className="flex items-center gap-1">
          <Filter className="h-3 w-3 text-muted-foreground" />
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
            Filter
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
              filterType === "all"
                ? "bg-primary text-primary-foreground"
                : "hover:bg-accent"
            }`}
            onClick={() => setFilterType("all")}
          >
            All
          </button>
          {(Object.keys(ANNOTATION_TYPE_CONFIG) as AnnotationType[]).map(
            (type) => (
              <button
                key={type}
                className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors flex items-center gap-1 ${
                  filterType === type
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent"
                }`}
                onClick={() => setFilterType(type)}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: ANNOTATION_TYPE_CONFIG[type].color,
                  }}
                />
                {ANNOTATION_TYPE_CONFIG[type].label}
              </button>
            )
          )}
        </div>
        <select
          className="w-full text-xs bg-muted px-2 py-1 rounded border border-input"
          value={filterPage}
          onChange={(e) => setFilterPage(e.target.value)}
        >
          <option value="all">All pages</option>
          {project.pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.route}
            </option>
          ))}
        </select>
      </div>

      {/* Annotation list */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {filtered.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">
                No annotations yet.
              </p>
              <p className="text-[10px] text-muted-foreground mt-1">
                Press <kbd className="px-1 py-0.5 rounded bg-muted border text-[9px]">Y</kbd> to enter annotation mode, then click on a page.
              </p>
            </div>
          ) : (
            (["P0", "P1", "P2"] as AnnotationPriority[]).map((priority) => {
              const items = byPriority[priority];
              if (items.length === 0) return null;
              return (
                <div key={priority}>
                  <p
                    className="text-[10px] uppercase tracking-wider font-semibold mb-1.5"
                    style={{ color: PRIORITY_CONFIG[priority].color }}
                  >
                    {PRIORITY_CONFIG[priority].label} ({items.length})
                  </p>
                  <div className="space-y-2">
                    {items.map((annotation) => (
                      <AnnotationItem
                        key={annotation.id}
                        annotation={annotation}
                        isSelected={selectedAnnotation?.id === annotation.id}
                        onSelect={() => {
                          selectAnnotation(annotation);
                          // Open the page preview to show the annotation
                          const page = project.pages.find(
                            (p) => p.id === annotation.pageId
                          );
                          if (page) openPreview(page);
                        }}
                        onDelete={() => deleteAnnotation(annotation.id)}
                      />
                    ))}
                  </div>
                  <Separator className="my-2" />
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
