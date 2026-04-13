"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ReactFlow,
  Background,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useProjectStore, type LinkPosition } from "@/store/project-store";
import PageNodeComponent from "./page-node";
import type { PageNode } from "@/lib/types";

const nodeTypes = { pageNode: PageNodeComponent };

// Linear-style page colors — indigo-violet primary, muted companions
const PAGE_COLORS = [
  "#5e6ad2", // brand indigo
  "#7170ff", // accent violet
  "#828fff", // accent hover
  "#27a644", // success green
  "#7a7fad", // security lavender
  "#8a8f98", // tertiary gray
  "#62666d", // quaternary gray
  "#d0d6e0", // silver
];

function getPageColor(index: number): string {
  return PAGE_COLORS[index % PAGE_COLORS.length];
}

function buildNodes(pages: PageNode[]): Node[] {
  const COLS = 2;
  const X_GAP = 1100;
  const Y_GAP = 800;

  return pages.map((page, i) => ({
    id: page.id,
    type: "pageNode",
    position: {
      x: (i % COLS) * X_GAP + 80,
      y: Math.floor(i / COLS) * Y_GAP + 80,
    },
    data: { ...page, color: getPageColor(i) },
  }));
}

/** Build edges from actual iframe link positions */
function buildEdgesFromPositions(
  pageRoutes: Set<string>,
  positionsMap: Record<string, LinkPosition[]>,
  pageColorMap: Record<string, string>,
  selectedPageId: string | null
): Edge[] {
  const edges: Edge[] = [];

  for (const [pageId, positions] of Object.entries(positionsMap)) {
    const color = pageColorMap[pageId] || "#5e6ad2";
    const isSelected = selectedPageId === pageId;
    const hrefOccurrence = new Map<string, number>();

    for (const lp of positions) {
      const occ = hrefOccurrence.get(lp.href) || 0;
      hrefOccurrence.set(lp.href, occ + 1);
      const handleId = `lp-${lp.href}-${occ}`;
      const normalizedLink = lp.href.replace(/\/$/, "") || "/";
      if (pageRoutes.has(normalizedLink) && normalizedLink !== pageId) {
        edges.push({
          id: `${pageId}->${handleId}->${normalizedLink}`,
          source: pageId,
          sourceHandle: handleId,
          target: normalizedLink,
          type: "smoothstep",
          zIndex: isSelected ? 1001 : 999,
          animated: !isSelected,
          style: {
            stroke: color,
            strokeWidth: isSelected ? 2.5 : 1.5,
            strokeDasharray: !isSelected ? "6 4" : undefined,
            opacity: isSelected ? 1 : selectedPageId !== null ? 0.35 : 0.55,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: color,
            width: 12,
            height: 12,
          },
        });
      }
    }
  }
  return edges;
}

function FlowCanvasInner() {
  const { project, linkPositionsMap, selectedPage, selectPage, setInspectedElement, isAnnotationMode, setAnnotationMode, undo } = useProjectStore();
  const [nodes, setNodes, onNodesChange] = useNodesState([] as Node[]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([] as Edge[]);
  const { fitView } = useReactFlow();

  // Track Space key for hand-tool panning
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);

  // Y key toggles annotation mode, Cmd+Z for undo, Space for hand tool
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+Z / Ctrl+Z undo
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      // Space → hand tool (pan mode)
      if (e.code === "Space") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        setIsSpaceHeld(true);
        return;
      }
      // Don't trigger shortcuts if typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "y" || e.key === "Y") {
        setAnnotationMode(!isAnnotationMode);
      }
      if (e.key === "Escape" && isAnnotationMode) {
        setAnnotationMode(false);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpaceHeld(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [isAnnotationMode, setAnnotationMode, undo]);

  // Set nodes when project changes
  useEffect(() => {
    if (!project) {
      setNodes([]);
      setEdges([]);
      return;
    }
    const newNodes = buildNodes(project.pages);
    setNodes(newNodes);
    setTimeout(() => fitView({ padding: 0.2 }), 100);
  }, [project, setNodes, setEdges, fitView]);

  // Build page color map from project pages
  const pageColorMap: Record<string, string> = {};
  if (project) {
    project.pages.forEach((p, i) => {
      pageColorMap[p.id] = getPageColor(i);
    });
  }

  // Rebuild edges when linkPositionsMap or selectedPage changes
  useEffect(() => {
    if (!project || Object.keys(linkPositionsMap).length === 0) return;

    const pageRoutes = new Set(project.pages.map((p) => p.route));

    const timer = setTimeout(() => {
      const newEdges = buildEdgesFromPositions(
        pageRoutes,
        linkPositionsMap,
        pageColorMap,
        selectedPage?.id || null
      );
      setEdges(newEdges);
    }, 100);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, linkPositionsMap, selectedPage, setEdges]);

  if (!project) {
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center space-y-5 max-w-md px-8">
          {/* Abstract icon */}
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.06)] flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M17.5 14v7M14 17.5h7" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-[590] tracking-[-0.3px] text-foreground">
              Start with a project
            </h2>
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Import your project to see every page as a visual canvas.
              Edit styles, inspect elements, and publish — all in one place.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0">
      {/* Annotation mode indicator */}
      {isAnnotationMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-primary text-primary-foreground px-4 py-1.5 rounded-full shadow-linear-elevated text-xs font-[510]">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          Annotation Mode — click to place a pin
          <button
            className="ml-1 px-1.5 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[10px]"
            onClick={() => setAnnotationMode(false)}
          >
            ESC
          </button>
        </div>
      )}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        onPaneClick={() => { selectPage(null); setInspectedElement(null); }}
        snapToGrid
        snapGrid={[20, 20]}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={2}
        panOnDrag
        panOnScroll
        zoomOnScroll
        zoomActivationKeyCode="Meta"
        zoomOnPinch
        nodesDraggable={!isSpaceHeld}
        elementsSelectable={!isSpaceHeld}
        nodesConnectable={!isSpaceHeld}
        proOptions={{ hideAttribution: true }}
        style={{ cursor: isSpaceHeld ? "grab" : undefined }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
      </ReactFlow>
    </div>
  );
}

export function FlowCanvas() {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner />
    </ReactFlowProvider>
  );
}
