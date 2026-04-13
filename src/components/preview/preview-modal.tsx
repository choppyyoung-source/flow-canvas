"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useProjectStore } from "@/store/project-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  VIEWPORT_SIZES,
  ANNOTATION_TYPE_CONFIG,
  PRIORITY_CONFIG,
  type ViewportSize,
  type AnnotationType,
  type AnnotationPriority,
} from "@/lib/types";
import { Separator } from "@/components/ui/separator";
import {
  X,
  Smartphone,
  Tablet,
  Monitor,
  RotateCcw,
  MapPin,
  Paintbrush,
  Zap,
  Database,
  ArrowRight,
  Trash2,
} from "lucide-react";

const TYPE_ICONS: Record<AnnotationType, React.ReactNode> = {
  design: <Paintbrush className="h-3.5 w-3.5" />,
  behavior: <Zap className="h-3.5 w-3.5" />,
  data: <Database className="h-3.5 w-3.5" />,
  flow: <ArrowRight className="h-3.5 w-3.5" />,
};

export function PreviewModal() {
  const {
    previewPage,
    isPreviewOpen,
    closePreview,
    previewViewport,
    setPreviewViewport,
    setSelectedElement,
    selectedElement,
    project,
    // Annotations
    isAnnotationMode,
    setAnnotationMode,
    annotationTypeToAdd,
    setAnnotationTypeToAdd,
    annotationPriority,
    setAnnotationPriority,
    addAnnotation,
    annotations,
    selectedAnnotation,
    selectAnnotation,
    deleteAnnotation,
  } = useProjectStore();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingPin, setPendingPin] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [commentText, setCommentText] = useState("");

  // Generate preview
  useEffect(() => {
    if (!previewPage || !isPreviewOpen) return;
    const cssVars = project?.designSystem?.rawCssVars || null;

    fetch("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: previewPage.code, cssVars }),
    })
      .then((res) => res.text())
      .then((html) => {
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
      });
  }, [previewPage, isPreviewOpen, previewViewport, project?.designSystem?.rawCssVars]);

  // Listen for element selection messages from iframe
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === "element-selected" && !isAnnotationMode) {
        setSelectedElement(e.data.data);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [setSelectedElement, isAnnotationMode]);

  const sendToIframe = useCallback(
    (message: Record<string, unknown>) => {
      iframeRef.current?.contentWindow?.postMessage(message, "*");
    },
    []
  );

  // Handle clicking on preview to add annotation pin
  const handlePreviewClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isAnnotationMode || !previewContainerRef.current) return;
      const rect = previewContainerRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setPendingPin({ x, y });
      setCommentText("");
    },
    [isAnnotationMode]
  );

  const handleAddAnnotation = useCallback(() => {
    if (!pendingPin || !commentText.trim() || !previewPage) return;
    addAnnotation({
      id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      pageId: previewPage.id,
      type: annotationTypeToAdd,
      priority: annotationPriority,
      comment: commentText.trim(),
      x: pendingPin.x,
      y: pendingPin.y,
      createdAt: new Date().toISOString(),
    });
    setPendingPin(null);
    setCommentText("");
  }, [
    pendingPin,
    commentText,
    previewPage,
    addAnnotation,
    annotationTypeToAdd,
    annotationPriority,
  ]);

  if (!isPreviewOpen || !previewPage) return null;

  const viewport = VIEWPORT_SIZES[previewViewport];
  const pageAnnotations = annotations.filter(
    (a) => a.pageId === previewPage.id
  );

  const viewportIcons: Record<ViewportSize, React.ReactNode> = {
    mobile: <Smartphone className="h-4 w-4" />,
    tablet: <Tablet className="h-4 w-4" />,
    desktop: <Monitor className="h-4 w-4" />,
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-card shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-sm">{previewPage.route}</span>
          <Badge variant="outline" className="text-xs">
            {viewport.width} x {viewport.height}
          </Badge>
          {pageAnnotations.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {pageAnnotations.length} annotations
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(Object.keys(VIEWPORT_SIZES) as ViewportSize[]).map((size) => (
            <Button
              key={size}
              variant={previewViewport === size ? "secondary" : "ghost"}
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setPreviewViewport(size)}
            >
              {viewportIcons[size]}
              {VIEWPORT_SIZES[size].label}
            </Button>
          ))}
          <div className="w-px h-6 bg-border mx-1" />
          <Button
            variant={isAnnotationMode ? "default" : "ghost"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => setAnnotationMode(!isAnnotationMode)}
          >
            <MapPin className="h-3.5 w-3.5" />
            Annotate
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => {
              if (previewUrl && iframeRef.current) {
                iframeRef.current.src = previewUrl;
              }
            }}
          >
            <RotateCcw className="h-3 w-3" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={closePreview}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Annotation type selector bar (shown when in annotation mode) */}
      {isAnnotationMode && (
        <div className="flex items-center gap-3 px-4 py-1.5 border-b bg-muted/50 shrink-0">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
            Pin type:
          </span>
          <div className="flex gap-1">
            {(Object.keys(ANNOTATION_TYPE_CONFIG) as AnnotationType[]).map(
              (type) => (
                <button
                  key={type}
                  className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-full border transition-colors ${
                    annotationTypeToAdd === type
                      ? "text-white"
                      : "hover:bg-accent"
                  }`}
                  style={
                    annotationTypeToAdd === type
                      ? {
                          backgroundColor: ANNOTATION_TYPE_CONFIG[type].color,
                          borderColor: ANNOTATION_TYPE_CONFIG[type].color,
                        }
                      : {}
                  }
                  onClick={() => setAnnotationTypeToAdd(type)}
                >
                  {TYPE_ICONS[type]}
                  {ANNOTATION_TYPE_CONFIG[type].label}
                </button>
              )
            )}
          </div>
          <div className="w-px h-5 bg-border" />
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
            Priority:
          </span>
          <div className="flex gap-1">
            {(["P0", "P1", "P2"] as AnnotationPriority[]).map((p) => (
              <button
                key={p}
                className={`text-[11px] px-2 py-0.5 rounded-full border transition-colors font-medium ${
                  annotationPriority === p
                    ? "text-white"
                    : "hover:bg-accent"
                }`}
                style={
                  annotationPriority === p
                    ? {
                        backgroundColor: PRIORITY_CONFIG[p].color,
                        borderColor: PRIORITY_CONFIG[p].color,
                      }
                    : { borderColor: PRIORITY_CONFIG[p].color, color: PRIORITY_CONFIG[p].color }
                }
                onClick={() => setAnnotationPriority(p)}
              >
                {p}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-muted-foreground ml-auto">
            Click on the preview to place a pin
          </span>
        </div>
      )}

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Preview area */}
        <div className="flex-1 flex items-center justify-center bg-muted/30 p-4 overflow-auto">
          <div
            ref={previewContainerRef}
            className={`bg-background border rounded-lg shadow-2xl overflow-hidden transition-all duration-300 relative ${
              isAnnotationMode ? "cursor-crosshair" : ""
            }`}
            style={{
              width: viewport.width,
              height: viewport.height,
              maxWidth: "100%",
              maxHeight: "100%",
            }}
            onClick={handlePreviewClick}
          >
            {previewUrl && (
              <iframe
                ref={iframeRef}
                src={previewUrl}
                className={`w-full h-full border-0 ${
                  isAnnotationMode ? "pointer-events-none" : ""
                }`}
                sandbox="allow-scripts"
                title={`Preview of ${previewPage.route}`}
              />
            )}

            {/* Render annotation pins */}
            {pageAnnotations.map((ann) => {
              const typeConfig = ANNOTATION_TYPE_CONFIG[ann.type];
              const isSelected = selectedAnnotation?.id === ann.id;
              return (
                <div
                  key={ann.id}
                  className={`absolute z-20 -translate-x-1/2 -translate-y-full group ${
                    isSelected ? "scale-125" : ""
                  }`}
                  style={{ left: `${ann.x}%`, top: `${ann.y}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectAnnotation(isSelected ? null : ann);
                  }}
                >
                  {/* Pin */}
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow-lg cursor-pointer transition-transform hover:scale-110 border-2 border-white/50"
                    style={{ backgroundColor: typeConfig.color }}
                  >
                    {TYPE_ICONS[ann.type]}
                  </div>
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block">
                    <div className="bg-popover text-popover-foreground text-[10px] px-2 py-1 rounded shadow-lg border whitespace-nowrap max-w-[200px] truncate">
                      <span
                        className="font-semibold mr-1"
                        style={{ color: PRIORITY_CONFIG[ann.priority].color }}
                      >
                        {ann.priority}
                      </span>
                      {ann.comment}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Pending pin with comment input */}
            {pendingPin && (
              <div
                className="absolute z-30"
                style={{ left: `${pendingPin.x}%`, top: `${pendingPin.y}%` }}
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow-lg -translate-x-1/2 -translate-y-full border-2 border-white animate-pulse"
                  style={{
                    backgroundColor:
                      ANNOTATION_TYPE_CONFIG[annotationTypeToAdd].color,
                  }}
                >
                  {TYPE_ICONS[annotationTypeToAdd]}
                </div>
                <div className="absolute top-2 left-4 bg-popover border rounded-lg shadow-xl p-3 w-[260px]">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Badge
                      className="text-[10px] text-white"
                      style={{
                        backgroundColor:
                          ANNOTATION_TYPE_CONFIG[annotationTypeToAdd].color,
                      }}
                    >
                      {ANNOTATION_TYPE_CONFIG[annotationTypeToAdd].label}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-[10px]"
                      style={{
                        borderColor: PRIORITY_CONFIG[annotationPriority].color,
                        color: PRIORITY_CONFIG[annotationPriority].color,
                      }}
                    >
                      {annotationPriority}
                    </Badge>
                  </div>
                  <textarea
                    className="w-full text-xs bg-muted px-2 py-1.5 rounded border border-input resize-none"
                    rows={3}
                    placeholder="Add your comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                        handleAddAnnotation();
                      }
                    }}
                    autoFocus
                  />
                  <div className="flex justify-end gap-1.5 mt-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7"
                      onClick={() => setPendingPin(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="text-xs h-7"
                      onClick={handleAddAnnotation}
                      disabled={!commentText.trim()}
                    >
                      Add Pin
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right panel: Inspector or selected annotation */}
        {(selectedElement || selectedAnnotation) && (
          <div className="w-[300px] border-l bg-card shrink-0 flex flex-col overflow-y-auto">
            {selectedAnnotation ? (
              <>
                <div className="flex items-center justify-between px-3 py-2 border-b">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Annotation
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => selectAnnotation(null)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                <div className="p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge
                      className="text-xs text-white"
                      style={{
                        backgroundColor:
                          ANNOTATION_TYPE_CONFIG[selectedAnnotation.type].color,
                      }}
                    >
                      {ANNOTATION_TYPE_CONFIG[selectedAnnotation.type].label}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-xs"
                      style={{
                        borderColor:
                          PRIORITY_CONFIG[selectedAnnotation.priority].color,
                        color:
                          PRIORITY_CONFIG[selectedAnnotation.priority].color,
                      }}
                    >
                      {selectedAnnotation.priority}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                      Page
                    </p>
                    <Badge variant="secondary" className="text-xs">
                      {selectedAnnotation.pageId}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                      Comment
                    </p>
                    <p className="text-sm">{selectedAnnotation.comment}</p>
                  </div>
                  <Separator />
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full text-xs gap-1.5"
                    onClick={() => {
                      deleteAnnotation(selectedAnnotation.id);
                      selectAnnotation(null);
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete Annotation
                  </Button>
                </div>
              </>
            ) : selectedElement ? (
              <>
                <div className="flex items-center justify-between px-3 py-2 border-b">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Inspector
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => setSelectedElement(null)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                <div className="p-3 space-y-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                      Element
                    </p>
                    <Badge variant="secondary" className="text-xs">
                      &lt;{selectedElement.tagName}&gt;
                    </Badge>
                  </div>
                  {selectedElement.textContent && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                        Text
                      </p>
                      <input
                        className="w-full text-sm bg-muted px-2 py-1.5 rounded border border-input"
                        defaultValue={selectedElement.textContent}
                        onChange={(e) =>
                          sendToIframe({
                            type: "update-text",
                            value: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                  {Object.entries(selectedElement.computedStyle).map(
                    ([prop, value]) => (
                      <div key={prop}>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
                          {prop.replace(/([A-Z])/g, " $1").trim()}
                        </p>
                        <div className="flex items-center gap-2">
                          {(prop === "color" ||
                            prop === "backgroundColor") && (
                            <input
                              type="color"
                              defaultValue={rgbToHex(value)}
                              className="h-7 w-7 rounded border cursor-pointer shrink-0"
                              onChange={(e) =>
                                sendToIframe({
                                  type: "update-style",
                                  property: prop,
                                  value: e.target.value,
                                })
                              }
                            />
                          )}
                          <input
                            className="flex-1 text-xs bg-muted px-2 py-1.5 rounded border border-input font-mono"
                            defaultValue={value}
                            onChange={(e) =>
                              sendToIframe({
                                type: "update-style",
                                property: prop,
                                value: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                    )
                  )}
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function rgbToHex(rgb: string): string {
  const match = rgb.match(/(\d+)/g);
  if (!match || match.length < 3) return "#000000";
  const hex = match
    .slice(0, 3)
    .map((n) => parseInt(n).toString(16).padStart(2, "0"))
    .join("");
  return `#${hex}`;
}
