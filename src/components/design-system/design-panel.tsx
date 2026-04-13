"use client";

import { useState, useCallback, useMemo } from "react";
import { useProjectStore } from "@/store/project-store";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { DesignToken } from "@/lib/types";
import {
  Palette,
  Type,
  Space,
  Circle,
  Package,
  ChevronDown,
  ChevronRight,
  X,
  Component,
  Layers,
} from "lucide-react";
import { ColorPicker } from "./color-picker";

// ─── Linear Design Tokens ───

const L = {
  panelBg: "#0f1011",
  elevatedBg: "#191a1b",
  surfaceBg: "rgba(255,255,255,0.03)",
  surfaceHover: "rgba(255,255,255,0.05)",
  inputBg: "rgba(255,255,255,0.04)",
  inputBgHover: "rgba(255,255,255,0.06)",
  inputBgFocus: "rgba(255,255,255,0.08)",
  borderSubtle: "rgba(255,255,255,0.05)",
  borderDefault: "rgba(255,255,255,0.08)",
  textPrimary: "#f7f8f8",
  textSecondary: "#d0d6e0",
  textTertiary: "#8a8f98",
  textQuaternary: "#62666d",
  brand: "#5e6ad2",
  accent: "#7170ff",
  accentHover: "#828fff",
  radiusMicro: 2,
  radiusButton: 6,
  radiusCard: 8,
  radiusPanel: 12,
} as const;

function ColorSwatch({
  token,
  onEdit,
}: {
  token: DesignToken;
  onEdit: (name: string, value: string) => void;
}) {
  const { highlightedToken, setHighlightedToken } = useProjectStore();
  const isHighlighted = highlightedToken === token.name;

  return (
    <div
      className="flex items-center gap-2 group cursor-pointer transition-colors"
      style={{
        padding: "3px 4px",
        margin: "0 -4px",
        borderRadius: L.radiusButton,
        background: isHighlighted ? "rgba(113,112,255,0.12)" : "transparent",
        outline: isHighlighted ? `1px solid rgba(113,112,255,0.25)` : "none",
      }}
      onMouseEnter={(e) => { if (!isHighlighted) e.currentTarget.style.background = L.surfaceHover; }}
      onMouseLeave={(e) => { if (!isHighlighted) e.currentTarget.style.background = "transparent"; }}
      onClick={() => setHighlightedToken(isHighlighted ? null : token.name)}
    >
      <ColorPicker name={token.name} value={token.value} onColorChange={onEdit} />
      <div className="min-w-0 flex-1">
        <p className="text-xs truncate" style={{ fontWeight: 510, color: L.textPrimary }}>
          {token.name.replace(/^--/, "")}
        </p>
        <p className="text-[10px] font-mono truncate" style={{ color: L.textQuaternary }}>
          {token.value}
        </p>
      </div>
      {isHighlighted && (
        <span className="text-[9px] shrink-0" style={{ color: L.accent }}>active</span>
      )}
    </div>
  );
}

function EditableTokenValue({
  token,
  onEdit,
}: {
  token: DesignToken;
  onEdit: (name: string, value: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(token.value);

  const handleCommit = () => {
    if (editValue !== token.value) {
      onEdit(token.name, editValue);
    }
    setIsEditing(false);
  };

  return (
    <div className="flex items-center justify-between gap-2 text-xs group">
      <span className="truncate min-w-0" style={{ fontWeight: 510, color: L.textPrimary }}>
        {token.name.replace(/^--/, "")}
      </span>
      {isEditing ? (
        <input
          autoFocus
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCommit();
            if (e.key === "Escape") {
              setEditValue(token.value);
              setIsEditing(false);
            }
          }}
          className="w-24 text-[10px] font-mono outline-none text-right"
          style={{
            background: L.inputBgFocus,
            border: `1px solid ${L.accent}`,
            borderRadius: L.radiusButton,
            padding: "2px 6px",
            color: L.textPrimary,
          }}
        />
      ) : (
        <button
          className="font-mono text-[10px] shrink-0 cursor-text transition-colors"
          style={{
            color: L.textQuaternary,
            borderRadius: L.radiusMicro,
            padding: "2px 6px",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; e.currentTarget.style.color = L.textSecondary; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = L.textQuaternary; }}
          onClick={() => setIsEditing(true)}
        >
          {token.value}
        </button>
      )}
    </div>
  );
}

function TokenSection({
  title,
  icon,
  tokens,
  renderItem,
}: {
  title: string;
  icon: React.ReactNode;
  tokens: DesignToken[];
  renderItem: (token: DesignToken, i: number) => React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(true);

  if (tokens.length === 0) return null;

  return (
    <div>
      <button
        className="flex items-center gap-2 w-full transition-colors"
        style={{ padding: "6px 8px", borderRadius: L.radiusButton }}
        onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? (
          <ChevronDown className="h-3 w-3" style={{ color: L.textQuaternary }} />
        ) : (
          <ChevronRight className="h-3 w-3" style={{ color: L.textQuaternary }} />
        )}
        {icon}
        <span className="text-xs flex-1 text-left" style={{ fontWeight: 510, color: L.textPrimary }}>
          {title}
        </span>
        <span
          className="text-[10px]"
          style={{
            background: L.inputBg,
            borderRadius: L.radiusMicro,
            padding: "0 6px",
            color: L.textQuaternary,
          }}
        >
          {tokens.length}
        </span>
      </button>
      {isOpen && (
        <div className="pl-4 pr-2 pb-2 space-y-2">
          {tokens.map((token, i) => renderItem(token, i))}
        </div>
      )}
    </div>
  );
}

function RadiusToken({
  token,
  onEdit,
}: {
  token: DesignToken;
  onEdit: (name: string, value: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(token.value);

  const handleCommit = () => {
    if (editValue !== token.value) {
      onEdit(token.name, editValue);
    }
    setIsEditing(false);
  };

  return (
    <div className="flex items-center gap-2 text-xs">
      <div
        className="h-5 w-5 shrink-0"
        style={{ borderRadius: token.value, border: `2px solid ${L.textTertiary}` }}
      />
      <span className="truncate min-w-0 flex-1" style={{ fontWeight: 510, color: L.textPrimary }}>
        {token.name.replace(/^--/, "")}
      </span>
      {isEditing ? (
        <input
          autoFocus
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={handleCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCommit();
            if (e.key === "Escape") {
              setEditValue(token.value);
              setIsEditing(false);
            }
          }}
          className="w-20 text-[10px] font-mono outline-none text-right"
          style={{
            background: L.inputBgFocus,
            border: `1px solid ${L.accent}`,
            borderRadius: L.radiusButton,
            padding: "2px 6px",
            color: L.textPrimary,
          }}
        />
      ) : (
        <button
          className="font-mono text-[10px] shrink-0 cursor-text transition-colors"
          style={{
            color: L.textQuaternary,
            borderRadius: L.radiusMicro,
            padding: "2px 6px",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; e.currentTarget.style.color = L.textSecondary; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = L.textQuaternary; }}
          onClick={() => setIsEditing(true)}
        >
          {token.value}
        </button>
      )}
    </div>
  );
}

interface ComponentInfo {
  name: string;
  pageIds: string[];
  pageNames: string[];
  count: number;
}

function ComponentSection({
  title,
  icon,
  components,
  onSelectPage,
  defaultOpen = false,
}: {
  title: string;
  icon: React.ReactNode;
  components: ComponentInfo[];
  onSelectPage: (pageId: string) => void;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        className="flex items-center gap-2 w-full transition-colors"
        style={{ padding: "6px 8px", borderRadius: L.radiusButton }}
        onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? (
          <ChevronDown className="h-3 w-3" style={{ color: L.textQuaternary }} />
        ) : (
          <ChevronRight className="h-3 w-3" style={{ color: L.textQuaternary }} />
        )}
        {icon}
        <span className="text-xs flex-1 text-left" style={{ fontWeight: 510, color: L.textPrimary }}>
          {title}
        </span>
        <span
          className="text-[10px]"
          style={{
            background: L.inputBg,
            borderRadius: L.radiusMicro,
            padding: "0 6px",
            color: L.textQuaternary,
          }}
        >
          {components.length}
        </span>
      </button>
      {isOpen && (
        <div className="pl-2 pr-2 pb-2 space-y-1.5">
          {components.map((comp) => (
            <ComponentCard key={comp.name} comp={comp} onSelectPage={onSelectPage} />
          ))}
        </div>
      )}
    </div>
  );
}

function ComponentCard({
  comp,
  onSelectPage,
}: {
  comp: ComponentInfo;
  onSelectPage: (pageId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="overflow-hidden"
      style={{
        borderRadius: L.radiusCard,
        border: `1px solid ${L.borderSubtle}`,
        background: L.surfaceBg,
      }}
    >
      <button
        className="flex items-center gap-2 w-full text-left transition-colors"
        style={{ padding: "6px 10px" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        onClick={() => setExpanded(!expanded)}
      >
        <Component className="h-3.5 w-3.5 shrink-0" style={{ color: L.accent }} />
        <span className="text-xs flex-1 truncate" style={{ fontWeight: 510, color: L.textPrimary }}>
          {comp.name}
        </span>
        <span
          className="text-[9px] shrink-0"
          style={{
            background: L.inputBg,
            borderRadius: L.radiusMicro,
            padding: "0 4px",
            color: L.textQuaternary,
          }}
        >
          {comp.count}x
        </span>
        {expanded
          ? <ChevronDown className="h-3 w-3 shrink-0" style={{ color: L.textQuaternary }} />
          : <ChevronRight className="h-3 w-3 shrink-0" style={{ color: L.textQuaternary }} />}
      </button>
      {expanded && (
        <div style={{ padding: "0 10px 8px", borderTop: `1px solid ${L.borderSubtle}` }}>
          <p className="text-[10px] py-1.5" style={{ color: L.textQuaternary }}>Used in:</p>
          {comp.pageNames.map((route, i) => (
            <button
              key={route}
              className="w-full text-left text-[11px] font-mono truncate transition-colors"
              style={{
                padding: "3px 8px",
                borderRadius: L.radiusMicro,
                color: L.textSecondary,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              onClick={() => onSelectPage(comp.pageIds[i])}
            >
              {route}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DesignPanel() {
  const { project, isDesignPanelOpen, toggleDesignPanel, setTokenOverride, selectPage } = useProjectStore();

  const handleColorEdit = useCallback(
    (name: string, hexValue: string) => {
      setTokenOverride(name, hexValue);
      const iframes = document.querySelectorAll("iframe");
      iframes.forEach((iframe) => {
        iframe.contentWindow?.postMessage(
          { type: "update-css-var", name, value: hexValue },
          "*"
        );
      });
    },
    [setTokenOverride]
  );

  const handleTokenEdit = useCallback(
    (name: string, value: string) => {
      setTokenOverride(name, value);
      const iframes = document.querySelectorAll("iframe");
      iframes.forEach((iframe) => {
        iframe.contentWindow?.postMessage(
          { type: "update-css-var", name, value },
          "*"
        );
      });
    },
    [setTokenOverride]
  );

  const componentMap = useMemo(() => {
    if (!project) return [];
    const map = new Map<string, ComponentInfo>();
    for (const page of project.pages) {
      const counts = new Map<string, number>();
      for (const comp of page.components) {
        counts.set(comp, (counts.get(comp) || 0) + 1);
      }
      for (const [name, count] of Array.from(counts.entries())) {
        const existing = map.get(name);
        if (existing) {
          existing.pageIds.push(page.id);
          existing.pageNames.push(page.route);
          existing.count += count;
        } else {
          map.set(name, { name, pageIds: [page.id], pageNames: [page.route], count });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.pageIds.length !== a.pageIds.length) return b.pageIds.length - a.pageIds.length;
      return a.name.localeCompare(b.name);
    });
  }, [project]);

  const sharedComponents = componentMap.filter(c => c.pageIds.length > 1);
  const pageSpecificComponents = componentMap.filter(c => c.pageIds.length === 1);

  const handleSelectPage = useCallback((pageId: string) => {
    if (!project) return;
    const page = project.pages.find(p => p.id === pageId);
    if (page) selectPage(page);
  }, [project, selectPage]);

  if (!project || !isDesignPanelOpen) return null;

  const { designSystem } = project;

  const sections: React.ReactNode[] = [];

  if (designSystem.colors.length > 0) {
    sections.push(
      <TokenSection
        key="colors"
        title="Colors"
        icon={<Palette className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
        tokens={designSystem.colors}
        renderItem={(token) => (
          <ColorSwatch key={token.name} token={token} onEdit={handleColorEdit} />
        )}
      />
    );
  }

  if (designSystem.typography.length > 0) {
    sections.push(
      <TokenSection
        key="typography"
        title="Typography"
        icon={<Type className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
        tokens={designSystem.typography}
        renderItem={(token) => (
          <EditableTokenValue key={token.name} token={token} onEdit={handleTokenEdit} />
        )}
      />
    );
  }

  if (designSystem.spacing.length > 0) {
    sections.push(
      <TokenSection
        key="spacing"
        title="Spacing"
        icon={<Space className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
        tokens={designSystem.spacing}
        renderItem={(token) => (
          <EditableTokenValue key={token.name} token={token} onEdit={handleTokenEdit} />
        )}
      />
    );
  }

  if (designSystem.radius.length > 0) {
    sections.push(
      <TokenSection
        key="radius"
        title="Border Radius"
        icon={<Circle className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
        tokens={designSystem.radius}
        renderItem={(token) => (
          <RadiusToken key={token.name} token={token} onEdit={handleTokenEdit} />
        )}
      />
    );
  }

  return (
    <div
      className="w-[280px] flex flex-col h-full shrink-0"
      style={{
        background: L.panelBg,
        borderRight: `1px solid ${L.borderSubtle}`,
        color: L.textPrimary,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-3"
        style={{
          height: 40,
          borderBottom: `1px solid ${L.borderSubtle}`,
        }}
      >
        <div className="flex items-center gap-2">
          <Palette className="h-3.5 w-3.5" style={{ color: L.accent }} />
          <span className="text-[13px]" style={{ fontWeight: 590, color: L.textPrimary }}>
            Design System
          </span>
        </div>
        <button
          className="flex items-center justify-center transition-colors"
          style={{
            width: 24,
            height: 24,
            borderRadius: L.radiusButton,
            color: L.textTertiary,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          onClick={toggleDesignPanel}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Component Library */}
      {designSystem.componentLibrary && (
        <div
          className="px-3 py-2"
          style={{ borderBottom: `1px solid ${L.borderSubtle}` }}
        >
          <div className="flex items-center gap-2">
            <Package className="h-3.5 w-3.5" style={{ color: L.textQuaternary }} />
            <span className="text-xs" style={{ color: L.textQuaternary }}>Library</span>
          </div>
          <span
            className="text-xs mt-1 inline-block"
            style={{
              background: L.inputBg,
              borderRadius: L.radiusMicro,
              padding: "1px 8px",
              color: L.textSecondary,
            }}
          >
            {designSystem.componentLibrary}
          </span>
        </div>
      )}

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {sections.length > 0 ? (
            sections.map((section, i) => (
              <div key={i}>
                {section}
                {i < sections.length - 1 && (
                  <div style={{ height: 1, background: L.borderSubtle, margin: "4px 8px" }} />
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-8">
              <Palette className="h-8 w-8 mx-auto mb-2" style={{ color: L.textQuaternary, opacity: 0.3 }} />
              <p className="text-xs" style={{ color: L.textQuaternary }}>
                No design tokens found.
              </p>
              <p className="text-[10px] mt-1" style={{ color: L.textQuaternary }}>
                Import a project with CSS variables or Tailwind config.
              </p>
            </div>
          )}

          {componentMap.length > 0 && (
            <>
              <div style={{ height: 1, background: L.borderSubtle, margin: "8px 8px" }} />

              {sharedComponents.length > 0 && (
                <ComponentSection
                  title="Shared Components"
                  icon={<Layers className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
                  components={sharedComponents}
                  onSelectPage={handleSelectPage}
                  defaultOpen
                />
              )}

              {pageSpecificComponents.length > 0 && (
                <ComponentSection
                  title="Page Components"
                  icon={<Component className="h-3.5 w-3.5" style={{ color: L.textTertiary }} />}
                  components={pageSpecificComponents}
                  onSelectPage={handleSelectPage}
                  defaultOpen={sharedComponents.length === 0}
                />
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
