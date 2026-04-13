"use client";

import { memo, useEffect, useRef, useState, useCallback } from "react";
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from "@xyflow/react";
import type { PageNode, Annotation, ViewportSize } from "@/lib/types";
import { ANNOTATION_TYPE_CONFIG, PRIORITY_CONFIG, VIEWPORT_SIZES } from "@/lib/types";
import { FileCode, Paintbrush, Zap, Database, ArrowRight } from "lucide-react";
import { useProjectStore } from "@/store/project-store";
import type { LinkPosition } from "@/store/project-store";
import { extractElementInfo, buildLayerTree, findElementBySelector } from "@/lib/dom-inspector";

// Fixed artboard scale and header
const ARTBOARD_SCALE = 0.75; // artboard = 75% of iframe size
const HEADER_H = 32;

function getViewportDimensions(viewport: ViewportSize) {
  const vp = VIEWPORT_SIZES[viewport];
  const IFRAME_W = vp.width;
  const IFRAME_H = vp.height;
  const ARTBOARD_W = Math.round(IFRAME_W * ARTBOARD_SCALE);
  const ARTBOARD_H = Math.round(IFRAME_H * ARTBOARD_SCALE);
  return { IFRAME_W, IFRAME_H, ARTBOARD_W, ARTBOARD_H, SCALE: ARTBOARD_SCALE };
}

const TYPE_ICONS: Record<string, React.ReactNode> = {
  design: <Paintbrush className="h-2.5 w-2.5" />,
  behavior: <Zap className="h-2.5 w-2.5" />,
  data: <Database className="h-2.5 w-2.5" />,
  flow: <ArrowRight className="h-2.5 w-2.5" />,
};

/** Normalize a CSS color string for comparison */
function normalizeColor(c: string): string {
  // Strip spaces for consistent comparison
  return c.replace(/\s+/g, "").toLowerCase();
}

/** Highlight box drawn around hovered elements */
interface HoverRect {
  x: number;
  y: number;
  width: number;
  height: number;
  tagName: string;
  text: string;
}

/** Measurement line between two rects */
interface MeasureLine {
  x1: number; y1: number;
  x2: number; y2: number;
  value: number;
  orientation: "h" | "v";
}

/** Calculate measurement lines between two rects (Figma Option+hover style) */
function calcMeasurements(a: HoverRect, b: HoverRect): MeasureLine[] {
  const lines: MeasureLine[] = [];

  const aRight = a.x + a.width;
  const aBottom = a.y + a.height;
  const bRight = b.x + b.width;
  const bBottom = b.y + b.height;
  const aCx = a.x + a.width / 2;
  const aCy = a.y + a.height / 2;
  const bCx = b.x + b.width / 2;
  const bCy = b.y + b.height / 2;

  // Vertical gap
  if (b.y > aBottom) {
    // B is below A
    lines.push({ x1: Math.max(aCx, bCx), y1: aBottom, x2: Math.max(aCx, bCx), y2: b.y, value: Math.round(b.y - aBottom), orientation: "v" });
  } else if (a.y > bBottom) {
    // A is below B
    lines.push({ x1: Math.max(aCx, bCx), y1: bBottom, x2: Math.max(aCx, bCx), y2: a.y, value: Math.round(a.y - bBottom), orientation: "v" });
  } else {
    // Overlapping vertically — show distances from edges
    if (b.y > a.y) {
      lines.push({ x1: bCx, y1: a.y, x2: bCx, y2: b.y, value: Math.round(b.y - a.y), orientation: "v" });
    }
    if (aBottom > bBottom) {
      lines.push({ x1: bCx, y1: bBottom, x2: bCx, y2: aBottom, value: Math.round(aBottom - bBottom), orientation: "v" });
    }
  }

  // Horizontal gap
  if (b.x > aRight) {
    // B is to the right of A
    lines.push({ x1: aRight, y1: Math.max(aCy, bCy), x2: b.x, y2: Math.max(aCy, bCy), value: Math.round(b.x - aRight), orientation: "h" });
  } else if (a.x > bRight) {
    // A is to the right of B
    lines.push({ x1: bRight, y1: Math.max(aCy, bCy), x2: a.x, y2: Math.max(aCy, bCy), value: Math.round(a.x - bRight), orientation: "h" });
  } else {
    // Overlapping horizontally — show distances from edges
    if (b.x > a.x) {
      lines.push({ x1: a.x, y1: bCy, x2: b.x, y2: bCy, value: Math.round(b.x - a.x), orientation: "h" });
    }
    if (aRight > bRight) {
      lines.push({ x1: bRight, y1: bCy, x2: aRight, y2: bCy, value: Math.round(aRight - bRight), orientation: "h" });
    }
  }

  return lines.filter((l) => l.value > 0);
}

/** Renders measurement lines between two elements */
function MeasurementOverlay({ lines }: { lines: MeasureLine[] }) {
  return (
    <>
      {lines.map((line, i) => {
        const isH = line.orientation === "h";
        const length = isH
          ? Math.abs(line.x2 - line.x1)
          : Math.abs(line.y2 - line.y1);
        if (length < 2) return null;

        const midX = (line.x1 + line.x2) / 2;
        const midY = (line.y1 + line.y2) / 2;

        return (
          <g key={i}>
            {/* Main line */}
            <line
              x1={line.x1} y1={line.y1}
              x2={line.x2} y2={line.y2}
              stroke="#7170ff" strokeWidth={1} strokeDasharray="3 2"
            />
            {/* End caps */}
            {isH ? (
              <>
                <line x1={line.x1} y1={line.y1 - 4} x2={line.x1} y2={line.y1 + 4} stroke="#7170ff" strokeWidth={1} />
                <line x1={line.x2} y1={line.y2 - 4} x2={line.x2} y2={line.y2 + 4} stroke="#7170ff" strokeWidth={1} />
              </>
            ) : (
              <>
                <line x1={line.x1 - 4} y1={line.y1} x2={line.x1 + 4} y2={line.y1} stroke="#7170ff" strokeWidth={1} />
                <line x1={line.x2 - 4} y1={line.y2} x2={line.x2 + 4} y2={line.y2} stroke="#7170ff" strokeWidth={1} />
              </>
            )}
            {/* Label background */}
            <rect
              x={midX - 14} y={midY - 8}
              width={28} height={16} rx={3}
              fill="#7170ff"
            />
            {/* Label text */}
            <text
              x={midX} y={midY + 4}
              textAnchor="middle" fill="white"
              fontSize={10} fontFamily="monospace" fontWeight={600}
            >
              {line.value}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** Annotation pin displayed on the page node */
function AnnotationPin({
  annotation,
  isSelected,
  onSelect,
  artboardW,
  artboardH,
}: {
  annotation: Annotation;
  isSelected: boolean;
  onSelect: () => void;
  artboardW: number;
  artboardH: number;
}) {
  const [showTooltip, setShowTooltip] = useState(false);
  const config = ANNOTATION_TYPE_CONFIG[annotation.type];
  const priorityConfig = PRIORITY_CONFIG[annotation.priority];
  const px = (annotation.x / 100) * artboardW;
  const py = (annotation.y / 100) * artboardH + HEADER_H;

  return (
    <div
      style={{
        position: "absolute",
        left: px,
        top: py,
        zIndex: 50,
        transform: "translate(-50%, -50%)",
      }}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      <div
        className="flex items-center justify-center rounded-full text-white shadow-lg cursor-pointer transition-transform"
        style={{
          width: isSelected ? 28 : 24,
          height: isSelected ? 28 : 24,
          backgroundColor: config.color,
          border: "2px solid rgba(255,255,255,0.8)",
          transform: isSelected ? "scale(1.15)" : undefined,
        }}
      >
        {TYPE_ICONS[annotation.type]}
      </div>
      {(showTooltip || isSelected) && (
        <div
          className="absolute left-8 top-1/2 -translate-y-1/2 bg-popover border rounded-lg shadow-xl p-2.5 min-w-[180px] max-w-[260px]"
          style={{ zIndex: 100 }}
        >
          <div className="flex items-center gap-1.5 mb-1">
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-white"
              style={{ backgroundColor: config.color }}
            >
              {config.label}
            </span>
            <span
              className="text-[10px] font-medium px-1 py-0.5 rounded border"
              style={{ borderColor: priorityConfig.color, color: priorityConfig.color }}
            >
              {annotation.priority}
            </span>
          </div>
          <p className="text-xs text-foreground leading-relaxed">{annotation.comment}</p>
        </div>
      )}
    </div>
  );
}

/** Inline annotation creation popover — Figma-style */
function AnnotationInput({
  x,
  y,
  pageId,
  targetSelector,
  onClose,
  artboardW,
  artboardH,
}: {
  x: number;
  y: number;
  pageId: string;
  targetSelector?: string;
  onClose: () => void;
  artboardW: number;
  artboardH: number;
}) {
  const { annotationTypeToAdd, annotationPriority, addAnnotation, setAnnotationTypeToAdd, setAnnotationPriority } = useProjectStore();
  const [comment, setComment] = useState("");
  const [showProps, setShowProps] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const config = ANNOTATION_TYPE_CONFIG[annotationTypeToAdd];

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const handleSubmit = useCallback(() => {
    if (!comment.trim()) return;
    const annotation: Annotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pageId,
      type: annotationTypeToAdd,
      priority: annotationPriority,
      comment: comment.trim(),
      x: (x / artboardW) * 100,
      y: ((y - HEADER_H) / artboardH) * 100,
      targetSelector,
      createdAt: new Date().toISOString(),
    };
    addAnnotation(annotation);
    onClose();
  }, [comment, pageId, annotationTypeToAdd, annotationPriority, x, y, targetSelector, addAnnotation, onClose, artboardW, artboardH]);

  const types = Object.keys(ANNOTATION_TYPE_CONFIG) as Array<keyof typeof ANNOTATION_TYPE_CONFIG>;
  const priorities = Object.keys(PRIORITY_CONFIG) as Array<keyof typeof PRIORITY_CONFIG>;

  const popLeft = Math.min(x + 16, artboardW - 296);
  const popTop = Math.max(y - 20, HEADER_H);

  return (
    <div
      className="absolute bg-popover border rounded-xl shadow-2xl w-[280px] overflow-hidden"
      style={{ left: popLeft, top: popTop, zIndex: 200 }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Header row — category + actions */}
      <div className="flex items-center justify-between px-3 py-2 border-b">
        <select
          className="text-xs bg-muted px-2 py-1 rounded border border-input outline-none cursor-pointer"
          value={annotationTypeToAdd}
          onChange={(e) => setAnnotationTypeToAdd(e.target.value as keyof typeof ANNOTATION_TYPE_CONFIG)}
        >
          {types.map((t) => (
            <option key={t} value={t}>{ANNOTATION_TYPE_CONFIG[t].label}</option>
          ))}
        </select>
        <div className="flex items-center gap-1">
          {/* Priority pills */}
          {priorities.map((p) => {
            const pc = PRIORITY_CONFIG[p];
            const active = p === annotationPriority;
            return (
              <button
                key={p}
                className="text-[10px] w-6 h-5 rounded flex items-center justify-center transition-all font-semibold"
                style={{
                  backgroundColor: active ? pc.color : "transparent",
                  color: active ? "white" : "hsl(var(--muted-foreground))",
                }}
                onClick={() => setAnnotationPriority(p)}
                title={pc.label}
              >
                {p}
              </button>
            );
          })}
          <div className="w-px h-4 bg-border mx-0.5" />
          <button
            className="text-muted-foreground hover:text-foreground p-0.5 transition-colors"
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>

      {/* Comment area */}
      <div className="px-3 py-2">
        <textarea
          ref={inputRef}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSubmit();
            if (e.key === "Escape") onClose();
          }}
          placeholder="Add an annotation"
          className="w-full text-sm bg-transparent resize-none border-0 outline-none placeholder:text-muted-foreground/60"
          rows={1}
        />
      </div>

      {/* Properties section */}
      {showProps && (
        <div className="px-3 pb-2 space-y-1.5">
          {targetSelector && (
            <div className="flex items-center gap-2 text-[10px]">
              <span className="text-muted-foreground w-14">Element</span>
              <code className="bg-muted px-1.5 py-0.5 rounded font-mono text-[10px]">{targetSelector}</code>
            </div>
          )}
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-muted-foreground w-14">Page</span>
            <span className="bg-muted px-1.5 py-0.5 rounded">{pageId}</span>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between px-3 py-1.5 border-t">
        <button
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
          onClick={() => setShowProps(!showProps)}
        >
          <span className="text-sm leading-none">+</span> Property
        </button>
        <button
          className="text-[11px] px-3 py-1 rounded-md text-white transition-all disabled:opacity-30"
          style={{ backgroundColor: comment.trim() ? config.color : "hsl(var(--muted-foreground))" }}
          disabled={!comment.trim()}
          onClick={handleSubmit}
        >
          Save
        </button>
      </div>
    </div>
  );
}

function PageNodeComponent({ data }: NodeProps) {
  const pageData = data as unknown as PageNode;
  const {
    selectPage, selectedPage, project, setLinkPositionsForPage,
    isAnnotationMode, annotations, selectedAnnotation, selectAnnotation,
    setInspectedElement, setLayerTree, inspectedElement, previewViewport,
    devServerPort, devServerReady,
  } = useProjectStore();
  const { IFRAME_W, IFRAME_H, ARTBOARD_W, ARTBOARD_H, SCALE } = getViewportDimensions(previewViewport);
  const updateNodeInternals = useUpdateNodeInternals();
  const isSelected = selectedPage?.id === pageData.id;
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const prevUrlRef = useRef<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [linkPositions, setLinkPositions] = useState<LinkPosition[]>([]);
  const [pendingPin, setPendingPin] = useState<{ x: number; y: number; selector?: string } | null>(null);
  const [hoverRect, setHoverRect] = useState<HoverRect | null>(null);

  const pageAnnotations = annotations.filter((a) => a.pageId === pageData.id);
  const [selectedElementRect, setSelectedElementRect] = useState<HoverRect | null>(null);
  const [isOptionHeld, setIsOptionHeld] = useState(false);
  const [tokenHighlightRects, setTokenHighlightRects] = useState<HoverRect[]>([]);

  // Track Option/Alt key for spacing measurement
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.altKey) setIsOptionHeld(true); };
    const up = (e: KeyboardEvent) => { if (!e.altKey) setIsOptionHeld(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // Build layer tree when this page is selected
  useEffect(() => {
    if (!isSelected || !previewUrl) return;
    const timer = setTimeout(() => {
      const doc = iframeRef.current?.contentDocument;
      if (!doc?.body) return;
      const tree = buildLayerTree(doc.body);
      setLayerTree(tree);
    }, 800);
    return () => clearTimeout(timer);
  }, [isSelected, previewUrl, setLayerTree]);

  // Listen for inspect-element events from layer panel
  useEffect(() => {
    const handler = (e: Event) => {
      const { selector, pageId } = (e as CustomEvent).detail;
      if (pageId !== pageData.id) return;
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const el = findElementBySelector(doc, selector);
      if (!el) return;
      const info = extractElementInfo(el, pageData.id);
      setInspectedElement(info);
      // Show selection highlight
      const rect = el.getBoundingClientRect();
      setSelectedElementRect({
        x: rect.left * SCALE,
        y: rect.top * SCALE,
        width: rect.width * SCALE,
        height: rect.height * SCALE,
        tagName: el.tagName.toLowerCase(),
        text: el.textContent?.trim().slice(0, 40) || "",
      });
    };
    window.addEventListener("inspect-element", handler);
    return () => window.removeEventListener("inspect-element", handler);
  }, [pageData.id, setInspectedElement]);

  // Listen for apply-style events from inspector panel — live editing
  useEffect(() => {
    const handler = (e: Event) => {
      const { pageId, selector, property, value } = (e as CustomEvent).detail;
      if (pageId !== pageData.id) return;
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const el = findElementBySelector(doc, selector);
      if (!el || !("style" in el)) return;
      // Apply the CSS property to the element
      const cssProp = property.replace(/[A-Z]/g, (m: string) => "-" + m.toLowerCase());
      (el as unknown as { style: CSSStyleDeclaration }).style.setProperty(cssProp, value);
      // Update selection highlight rect
      const rect = el.getBoundingClientRect();
      setSelectedElementRect({
        x: rect.left * SCALE,
        y: rect.top * SCALE,
        width: rect.width * SCALE,
        height: rect.height * SCALE,
        tagName: el.tagName.toLowerCase(),
        text: el.textContent?.trim().slice(0, 40) || "",
      });
    };
    window.addEventListener("apply-style", handler);
    return () => window.removeEventListener("apply-style", handler);
  }, [pageData.id]);

  // Listen for replace-image events from inspector
  useEffect(() => {
    const handler = (e: Event) => {
      const { pageId, selector, blobUrl } = (e as CustomEvent).detail;
      if (pageId !== pageData.id) return;
      const doc = iframeRef.current?.contentDocument;
      if (!doc) return;
      const el = findElementBySelector(doc, selector);
      if (!el || el.tagName.toLowerCase() !== "img") return;
      (el as HTMLImageElement).src = blobUrl;
    };
    window.addEventListener("replace-image", handler);
    return () => window.removeEventListener("replace-image", handler);
  }, [pageData.id]);

  // Clear selected element rect when inspectedElement changes externally
  useEffect(() => {
    if (!inspectedElement || inspectedElement.pageId !== pageData.id) {
      setSelectedElementRect(null);
    }
  }, [inspectedElement, pageData.id]);

  // Highlight elements using a specific design token (CSS variable)
  useEffect(() => {
    const handler = (e: Event) => {
      const { token } = (e as CustomEvent).detail;
      if (!token) { setTokenHighlightRects([]); return; }
      const doc = iframeRef.current?.contentDocument;
      if (!doc) { setTokenHighlightRects([]); return; }
      // Find all elements whose computed style uses this CSS variable
      const varName = token.startsWith("--") ? token : `--${token}`;
      const varValue = doc.documentElement
        ? getComputedStyle(doc.documentElement).getPropertyValue(varName).trim()
        : "";
      if (!varValue) { setTokenHighlightRects([]); return; }
      const rects: HoverRect[] = [];
      const allEls = doc.querySelectorAll("*");
      allEls.forEach((el) => {
        const cs = getComputedStyle(el);
        // Check if background-color or color matches the token value
        const bg = cs.backgroundColor;
        const fg = cs.color;
        const border = cs.borderColor;
        const matchesVar = [bg, fg, border].some((v) => {
          if (!v) return false;
          // Normalize and compare
          return normalizeColor(v) === normalizeColor(varValue);
        });
        if (matchesVar) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            rects.push({
              x: rect.left * SCALE,
              y: rect.top * SCALE,
              width: rect.width * SCALE,
              height: rect.height * SCALE,
              tagName: el.tagName.toLowerCase(),
              text: "",
            });
          }
        }
      });
      setTokenHighlightRects(rects);
    };
    window.addEventListener("highlight-token", handler);
    return () => window.removeEventListener("highlight-token", handler);
  }, [SCALE]);

  useEffect(() => {
    // Live dev server mode: use actual running app
    if (devServerReady && devServerPort) {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
      prevUrlRef.current = null;
      setPreviewUrl(`/api/project/proxy?port=${devServerPort}&path=${encodeURIComponent(pageData.route)}`);
      return;
    }

    // Fallback: static preview via regex renderer
    const cssVars = project?.designSystem?.rawCssVars || null;
    fetch("/api/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: pageData.code, cssVars, pageId: pageData.id }),
    })
      .then((res) => res.text())
      .then((html) => {
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
        prevUrlRef.current = url;
        setPreviewUrl(url);
      })
      .catch(() => {});
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, [pageData.code, pageData.route, pageData.id, project?.designSystem?.rawCssVars, devServerReady, devServerPort]);

  // Scan link positions
  useEffect(() => {
    if (!previewUrl) return;
    let cancelled = false;
    let retryCount = 0;
    const scan = () => {
      if (cancelled) return;
      const doc = iframeRef.current?.contentDocument;
      if (!doc) { if (retryCount++ < 20) setTimeout(scan, 300); return; }
      const links = doc.querySelectorAll('a[href^="/"]');
      if (links.length === 0) { if (retryCount++ < 20) setTimeout(scan, 300); return; }
      const positions: LinkPosition[] = [];
      links.forEach((a) => {
        const rect = a.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        positions.push({
          href: a.getAttribute("href") || "/",
          label: a.textContent?.trim()?.slice(0, 50) || a.getAttribute("href") || "",
          x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
          width: rect.width, height: rect.height,
        });
      });
      if (positions.length > 0) {
        setLinkPositions(positions);
        setLinkPositionsForPage(pageData.id, positions);
        setTimeout(() => updateNodeInternals(pageData.id), 50);
      } else if (retryCount++ < 20) {
        setTimeout(scan, 300);
      }
    };
    setTimeout(scan, 500);
    return () => { cancelled = true; };
  }, [previewUrl, pageData.id]);

  // Element hover detection — works in both annotation and normal mode
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!iframeRef.current?.contentDocument || pendingPin) {
        setHoverRect(null);
        return;
      }
      const artboardRect = e.currentTarget.getBoundingClientRect();
      // Account for React Flow zoom: screen size / CSS size
      const zoom = artboardRect.width / ARTBOARD_W;
      const iframeX = (e.clientX - artboardRect.left) / (zoom * SCALE);
      const iframeY = (e.clientY - artboardRect.top) / (zoom * SCALE);
      const doc = iframeRef.current.contentDocument;
      const el = doc.elementFromPoint(iframeX, iframeY);
      if (!el || el === doc.body || el === doc.documentElement) {
        setHoverRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      setHoverRect({
        x: rect.left * SCALE,
        y: rect.top * SCALE,
        width: rect.width * SCALE,
        height: rect.height * SCALE,
        tagName: el.tagName.toLowerCase(),
        text: el.textContent?.trim().slice(0, 40) || "",
      });
    },
    [pendingPin, ARTBOARD_W, SCALE]
  );

  const handleMouseLeave = useCallback(() => {
    setHoverRect(null);
  }, []);


  const handleArtboardClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      // Account for React Flow zoom: screen size / CSS size
      const zoom = rect.width / ARTBOARD_W;
      const iframeX = (e.clientX - rect.left) / (zoom * SCALE);
      const iframeY = (e.clientY - rect.top) / (zoom * SCALE);

      if (isAnnotationMode) {
        // Annotation mode: place pin
        const x = (e.clientX - rect.left) / zoom;
        const y = (e.clientY - rect.top) / zoom + HEADER_H;
        let selector: string | undefined;
        if (iframeRef.current?.contentDocument) {
          const el = iframeRef.current.contentDocument.elementFromPoint(iframeX, iframeY);
          if (el && el !== iframeRef.current.contentDocument.body) {
            const tag = el.tagName.toLowerCase();
            const cls = el.className && typeof el.className === "string"
              ? "." + el.className.split(" ").filter(Boolean).join(".")
              : "";
            selector = tag + cls;
          }
        }
        setPendingPin({ x, y, selector });
        setHoverRect(null);
      } else {
        // Normal mode: inspect element
        if (!iframeRef.current?.contentDocument) return;
        const doc = iframeRef.current.contentDocument;
        const el = doc.elementFromPoint(iframeX, iframeY);
        if (el && el !== doc.body && el !== doc.documentElement) {
          const info = extractElementInfo(el, pageData.id);
          setInspectedElement(info);
          // Set selection highlight
          const elRect = el.getBoundingClientRect();
          setSelectedElementRect({
            x: elRect.left * SCALE,
            y: elRect.top * SCALE,
            width: elRect.width * SCALE,
            height: elRect.height * SCALE,
            tagName: el.tagName.toLowerCase(),
            text: el.textContent?.trim().slice(0, 40) || "",
          });
          setHoverRect(null);
          // Also select the page
          selectPage(pageData);
        }
      }
    },
    [isAnnotationMode, pageData, setInspectedElement, selectPage, ARTBOARD_W, SCALE]
  );

  return (
    <div
      className={`rounded-xl border bg-card shadow-linear-ring transition-all relative ${
        isAnnotationMode ? "cursor-crosshair" : "cursor-pointer"
      } ${
        isSelected
          ? "ring-2 shadow-linear-elevated"
          : isHovered
          ? "border-[rgba(255,255,255,0.15)] shadow-linear-elevated"
          : "border-[rgba(255,255,255,0.06)]"
      }`}
      style={{
        width: ARTBOARD_W,
        ...(isSelected ? {
          borderColor: (data as Record<string, unknown>).color as string,
          "--tw-ring-color": (data as Record<string, unknown>).color as string,
        } : {}),
      }}
      onClick={() => { if (!isAnnotationMode) selectPage(pageData); }}

      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); setHoverRect(null); }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-transparent !w-1 !h-1 !border-0 !min-w-0 !min-h-0"
      />

      {/* Route label bar */}
      <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.05)] px-3 py-2 rounded-t-xl">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: (data as Record<string, unknown>).color as string || "#5e6ad2" }}
          />
          <span className="font-[590] text-[12px] tracking-[-0.2px] truncate">{pageData.route}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {pageAnnotations.length > 0 && (
            <span className="text-[9px] font-[510] text-muted-foreground bg-[rgba(255,255,255,0.05)] px-1.5 py-0.5 rounded-full">
              {pageAnnotations.length}
            </span>
          )}
        </div>
      </div>

      {/* Artboard preview */}
      <div
        ref={artboardRef}
        className="relative bg-background overflow-hidden"
        style={{ height: ARTBOARD_H }}
        onClick={handleArtboardClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {previewUrl ? (
          <iframe
            ref={iframeRef}
            src={previewUrl}
            className="origin-top-left"
            style={{
              width: IFRAME_W,
              height: IFRAME_H,
              transform: `scale(${SCALE})`,
              transformOrigin: "top left",
              pointerEvents: "none",
            }}
            sandbox="allow-scripts allow-same-origin"
            title={`Preview of ${pageData.route}`}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-2">
              <FileCode className="h-8 w-8 mx-auto text-muted-foreground/30" />
              <p className="text-xs text-muted-foreground">Loading preview...</p>
            </div>
          </div>
        )}

        {/* Token highlight — elements using a selected design token */}
        {tokenHighlightRects.length > 0 && tokenHighlightRects.map((r, i) => (
          <div
            key={`tok-${i}`}
            className="absolute pointer-events-none animate-pulse"
            style={{
              left: r.x,
              top: r.y,
              width: r.width,
              height: r.height,
              border: "2px solid #f59e0b",
              borderRadius: 3,
              zIndex: 38,
              backgroundColor: "rgba(245, 158, 11, 0.08)",
            }}
          />
        ))}

        {/* Selected element highlight (persistent blue border) */}
        {selectedElementRect && !isAnnotationMode && (
          <>
            <div
              className="absolute pointer-events-none"
              style={{
                left: selectedElementRect.x,
                top: selectedElementRect.y,
                width: selectedElementRect.width,
                height: selectedElementRect.height,
                border: "2px solid #5e6ad2",
                borderRadius: 2,
                zIndex: 39,
                backgroundColor: "rgba(94, 106, 210, 0.06)",
              }}
            />
            {/* Extension lines when Option held */}
            {isOptionHeld && (
              <svg
                className="absolute inset-0 pointer-events-none"
                width={ARTBOARD_W}
                height={ARTBOARD_H}
                style={{ zIndex: 38 }}
              >
                {/* Horizontal extension lines */}
                <line x1={0} y1={selectedElementRect.y} x2={ARTBOARD_W} y2={selectedElementRect.y}
                  stroke="#7170ff" strokeWidth={0.5} strokeDasharray="4 3" opacity={0.5} />
                <line x1={0} y1={selectedElementRect.y + selectedElementRect.height} x2={ARTBOARD_W} y2={selectedElementRect.y + selectedElementRect.height}
                  stroke="#7170ff" strokeWidth={0.5} strokeDasharray="4 3" opacity={0.5} />
                {/* Vertical extension lines */}
                <line x1={selectedElementRect.x} y1={0} x2={selectedElementRect.x} y2={ARTBOARD_H}
                  stroke="#7170ff" strokeWidth={0.5} strokeDasharray="4 3" opacity={0.5} />
                <line x1={selectedElementRect.x + selectedElementRect.width} y1={0} x2={selectedElementRect.x + selectedElementRect.width} y2={ARTBOARD_H}
                  stroke="#7170ff" strokeWidth={0.5} strokeDasharray="4 3" opacity={0.5} />
              </svg>
            )}
          </>
        )}

        {/* Hover highlight box — works in both normal and annotation mode */}
        {hoverRect && !pendingPin && (
          <>
            <div
              className="absolute pointer-events-none"
              style={{
                left: hoverRect.x,
                top: hoverRect.y,
                width: hoverRect.width,
                height: hoverRect.height,
                border: isAnnotationMode ? "2px solid #5e6ad2" : "1.5px solid #5e6ad2",
                borderRadius: 2,
                zIndex: 40,
                backgroundColor: isAnnotationMode
                  ? "rgba(94, 106, 210, 0.08)"
                  : "rgba(94, 106, 210, 0.04)",
              }}
            />
            {isAnnotationMode && (
              <div
                className="absolute pointer-events-none"
                style={{
                  left: hoverRect.x + 3,
                  top: hoverRect.y + 3,
                  width: Math.max(0, hoverRect.width - 6),
                  height: Math.max(0, hoverRect.height - 6),
                  border: "1px dashed rgba(94, 106, 210, 0.5)",
                  borderRadius: 1,
                  zIndex: 40,
                }}
              />
            )}
            {/* Element tag label */}
            <div
              className="absolute pointer-events-none px-1.5 py-0.5 text-white text-[10px] font-mono rounded-sm"
              style={{
                left: hoverRect.x,
                top: Math.max(0, hoverRect.y - 18),
                backgroundColor: "#5e6ad2",
                zIndex: 41,
              }}
            >
              {hoverRect.tagName}
              {hoverRect.text && (
                <span className="ml-1 opacity-70 font-sans">
                  {hoverRect.text.length > 20 ? hoverRect.text.slice(0, 20) + "..." : hoverRect.text}
                </span>
              )}
            </div>
          </>
        )}

        {/* Option+hover spacing measurement overlay */}
        {isOptionHeld && selectedElementRect && hoverRect && !isAnnotationMode && (
          <svg
            className="absolute inset-0 pointer-events-none"
            width={ARTBOARD_W}
            height={ARTBOARD_H}
            style={{ zIndex: 45 }}
          >
            <MeasurementOverlay lines={calcMeasurements(selectedElementRect, hoverRect)} />
          </svg>
        )}

        {/* Annotation mode subtle overlay */}
        {isAnnotationMode && !pendingPin && (
          <div className="absolute inset-0 bg-primary/[0.03] pointer-events-none" />
        )}
      </div>

      {/* Annotation pins */}
      {pageAnnotations.map((ann) => (
        <AnnotationPin
          key={ann.id}
          annotation={ann}
          isSelected={selectedAnnotation?.id === ann.id}
          onSelect={() => selectAnnotation(selectedAnnotation?.id === ann.id ? null : ann)}
          artboardW={ARTBOARD_W}
          artboardH={ARTBOARD_H}
        />
      ))}

      {/* Pending annotation input */}
      {pendingPin && (
        <AnnotationInput
          x={pendingPin.x}
          y={pendingPin.y}
          pageId={pageData.id}
          targetSelector={pendingPin.selector}
          onClose={() => setPendingPin(null)}
          artboardW={ARTBOARD_W}
          artboardH={ARTBOARD_H}
        />
      )}

      {/* Source handles */}
      {linkPositions.map((lp, i) => {
        const handleX = Math.min((lp.x + lp.width / 2) * SCALE, ARTBOARD_W - 2);
        const handleY = lp.y * SCALE + HEADER_H;
        let occ = 0;
        for (let j = 0; j < i; j++) { if (linkPositions[j].href === lp.href) occ++; }
        return (
          <div
            key={`lp-wrap-${lp.href}-${occ}`}
            style={{ position: "absolute", left: handleX, top: handleY, width: 1, height: 1, zIndex: 10 }}
          >
            <Handle
              type="source"
              position={Position.Right}
              id={`lp-${lp.href}-${occ}`}
              className="!bg-transparent !w-1 !h-1 !border-0 !min-w-0 !min-h-0"
              style={{ position: "relative", left: 0, top: 0, transform: "none" }}
            />
          </div>
        );
      })}

      {linkPositions.length === 0 && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!bg-transparent !w-1 !h-1 !border-0 !min-w-0 !min-h-0"
        />
      )}
    </div>
  );
}

export default memo(PageNodeComponent);
