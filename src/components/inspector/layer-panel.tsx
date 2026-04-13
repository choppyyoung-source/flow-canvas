"use client";

import { useState } from "react";
import { useProjectStore } from "@/store/project-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChevronRight,
  ChevronDown,
  Type,
  Image,
  Square,
  Columns3,
  Rows3,
  MousePointer2,
  EyeOff,
  LayoutGrid,
} from "lucide-react";
import type { LayerNode } from "@/lib/types";

// ─── Linear Design Tokens ───

const L = {
  panelBg: "#0f1011",
  surfaceHover: "rgba(255,255,255,0.05)",
  borderSubtle: "rgba(255,255,255,0.05)",
  textPrimary: "#f7f8f8",
  textSecondary: "#d0d6e0",
  textTertiary: "#8a8f98",
  textQuaternary: "#62666d",
  accent: "#7170ff",
  accentBg: "rgba(113,112,255,0.12)",
  radiusButton: 6,
} as const;

function LayerIcon({ node }: { node: LayerNode }) {
  if (node.isHidden) return <EyeOff className="h-3 w-3" style={{ color: L.textQuaternary, opacity: 0.5 }} />;
  if (node.isText && !node.hasChildren)
    return <Type className="h-3 w-3" style={{ color: L.textQuaternary }} />;
  if (node.tagName === "img" || node.tagName === "svg")
    return <Image className="h-3 w-3" style={{ color: L.textQuaternary }} />;
  if (node.isAutoLayout) {
    const isRow = node.displayName.includes("Row") || node.className.includes("flex-row");
    return isRow ? (
      <Columns3 className="h-3 w-3" style={{ color: L.accent }} />
    ) : (
      <Rows3 className="h-3 w-3" style={{ color: L.accent }} />
    );
  }
  if (node.tagName === "button" || node.tagName === "a")
    return <MousePointer2 className="h-3 w-3" style={{ color: L.textQuaternary }} />;
  return <Square className="h-3 w-3" style={{ color: L.textQuaternary }} />;
}

function LayerTreeNode({
  node,
  selectedSelector,
  onSelect,
  initialExpanded,
}: {
  node: LayerNode;
  selectedSelector: string | null;
  onSelect: (selector: string) => void;
  initialExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(
    initialExpanded && node.depth < 3
  );
  const isSelected = selectedSelector === node.selector;

  return (
    <div>
      <div
        className="flex items-center gap-0.5 pr-2 cursor-pointer transition-colors text-xs group"
        style={{
          paddingTop: 3,
          paddingBottom: 3,
          paddingLeft: node.depth * 16 + 8,
          background: isSelected ? L.accentBg : "transparent",
          color: isSelected ? L.accent : L.textPrimary,
          opacity: node.isHidden ? 0.4 : 1,
        }}
        onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = L.surfaceHover; }}
        onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = isSelected ? L.accentBg : "transparent"; }}
        onClick={() => onSelect(node.selector)}
      >
        {node.hasChildren ? (
          <button
            className="p-0.5 shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
          >
            {expanded ? (
              <ChevronDown className="h-3 w-3" style={{ color: L.textQuaternary }} />
            ) : (
              <ChevronRight className="h-3 w-3" style={{ color: L.textQuaternary }} />
            )}
          </button>
        ) : (
          <span className="w-4 shrink-0" />
        )}

        <LayerIcon node={node} />

        <span
          className="ml-1 truncate text-[11px]"
          style={{ fontWeight: isSelected ? 510 : 400 }}
        >
          {node.displayName}
        </span>

        {node.isAutoLayout && (
          <LayoutGrid
            className="h-2.5 w-2.5 ml-auto shrink-0 opacity-0 group-hover:opacity-100"
            style={{ color: L.accent }}
          />
        )}
      </div>

      {expanded &&
        node.children.map((child, i) => (
          <LayerTreeNode
            key={`${child.selector}-${i}`}
            node={child}
            selectedSelector={selectedSelector}
            onSelect={onSelect}
            initialExpanded={node.depth < 2}
          />
        ))}
    </div>
  );
}

export function LayerPanel() {
  const {
    layerTree,
    isLayerPanelOpen,
    inspectedElement,
    selectedPage,
    project,
  } = useProjectStore();

  if (!isLayerPanelOpen || !selectedPage) return null;

  return (
    <div
      className="w-[260px] flex flex-col h-full shrink-0"
      style={{
        background: L.panelBg,
        borderRight: `1px solid ${L.borderSubtle}`,
        color: L.textPrimary,
      }}
    >
      {/* Pages section */}
      <div className="px-3 py-2" style={{ borderBottom: `1px solid ${L.borderSubtle}` }}>
        <div
          className="text-[10px] uppercase tracking-wider mb-1.5"
          style={{ fontWeight: 510, color: L.textQuaternary }}
        >
          Pages
        </div>
        {project?.pages.map((page) => {
          const isActive = selectedPage?.id === page.id;
          return (
            <div
              key={page.id}
              className="flex items-center gap-2 py-1 px-2 text-xs cursor-pointer transition-colors"
              style={{
                borderRadius: L.radiusButton,
                background: isActive ? L.accentBg : "transparent",
                color: isActive ? L.accent : L.textPrimary,
                fontWeight: isActive ? 510 : 400,
              }}
              onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = L.surfaceHover; }}
              onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = isActive ? L.accentBg : "transparent"; }}
              onClick={() => useProjectStore.getState().selectPage(page)}
            >
              <span className="text-[10px]" style={{ color: L.textQuaternary }}>&lt;/&gt;</span>
              <span className="truncate">{page.route}</span>
            </div>
          );
        })}
      </div>

      {/* Layers section */}
      <div
        className="flex items-center justify-between px-3 py-2"
        style={{ borderBottom: `1px solid ${L.borderSubtle}` }}
      >
        <span
          className="text-[10px] uppercase tracking-wider"
          style={{ fontWeight: 510, color: L.textQuaternary }}
        >
          Layers
        </span>
      </div>

      <ScrollArea className="flex-1">
        {layerTree ? (
          <div className="py-1">
            <LayerTreeNode
              node={layerTree}
              selectedSelector={inspectedElement?.selector || null}
              onSelect={(selector) => {
                window.dispatchEvent(
                  new CustomEvent("inspect-element", {
                    detail: { selector, pageId: selectedPage.id },
                  })
                );
              }}
              initialExpanded={true}
            />
          </div>
        ) : (
          <div
            className="flex items-center justify-center h-32 text-[11px]"
            style={{ color: L.textQuaternary }}
          >
            Select a page to see layers
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
