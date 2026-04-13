"use client";

import { useEffect } from "react";
import { FlowCanvas } from "@/components/canvas/flow-canvas";
import { DesignPanel } from "@/components/design-system/design-panel";
import { AnnotationPanel } from "@/components/annotations/annotation-panel";
import { ExportModal } from "@/components/export/export-modal";
import { AiModal } from "@/components/export/ai-modal";
import { ImportDialog } from "@/components/import/import-dialog";
import { PublishModal } from "@/components/publish/publish-modal";
import { InspectorPanel } from "@/components/inspector/inspector-panel";
import { LayerPanel } from "@/components/inspector/layer-panel";
import { useProjectStore } from "@/store/project-store";
import {
  RotateCcw,
  Palette,
  MessageSquare,
  FileText,
  Sparkles,
  GitBranch,
  Layers,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";
import type { ViewportSize } from "@/lib/types";

// ─── Linear Design Tokens ───

const L = {
  panelBg: "#0f1011",
  elevatedBg: "#191a1b",
  surfaceBg: "rgba(255,255,255,0.03)",
  surfaceHover: "rgba(255,255,255,0.05)",
  inputBg: "rgba(255,255,255,0.04)",
  borderSubtle: "rgba(255,255,255,0.05)",
  borderDefault: "rgba(255,255,255,0.08)",
  textPrimary: "#f7f8f8",
  textSecondary: "#d0d6e0",
  textTertiary: "#8a8f98",
  textQuaternary: "#62666d",
  brand: "#5e6ad2",
  accent: "#7170ff",
  accentHover: "#828fff",
  radiusButton: 6,
} as const;

function ToolbarButton({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className="flex items-center gap-1.5 text-[11px] transition-colors"
      style={{
        height: 28,
        padding: "0 8px",
        borderRadius: L.radiusButton,
        background: active ? "rgba(113,112,255,0.12)" : "transparent",
        color: active ? L.accent : L.textTertiary,
        fontWeight: 510,
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = L.surfaceHover;
          e.currentTarget.style.color = L.textSecondary;
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.background = "transparent";
          e.currentTarget.style.color = L.textTertiary;
        }
      }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function Home() {
  const {
    project,
    error,
    reset,
    toggleDesignPanel,
    isDesignPanelOpen,
    isAnnotationPanelOpen,
    toggleAnnotationPanel,
    annotations,
    setExportModalOpen,
    setAiModalOpen,
    setPublishModalOpen,
    setProject,
    isLayerPanelOpen,
    toggleLayerPanel,
    inspectedElement,
    previewViewport,
    setPreviewViewport,
    undo,
    redo,
    devServerLoading,
    devServerReady,
    devServerError,
    startDevServer,
  } = useProjectStore();

  // Auto-start dev server when project is imported with allFiles
  useEffect(() => {
    if (project?.allFiles && !devServerReady && !devServerLoading) {
      startDevServer(project.allFiles, project.name);
    }
  }, [project, devServerReady, devServerLoading, startDevServer]);

  // Keyboard shortcuts: Cmd+Z / Cmd+Shift+Z
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [undo, redo]);

  // Auto-load sample project when ?demo is in URL
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search.includes("demo") || project) return;
    let cancelled = false;
    const load = () => {
      fetch("/sample-nextjs-app.zip")
        .then((r) => r.blob())
        .then((blob) => {
          const fd = new FormData();
          fd.append("file", new File([blob], "sample.zip", { type: "application/zip" }));
          return fetch("/api/analyze", { method: "POST", body: fd });
        })
        .then((r) => r.json())
        .then((data) => {
          if (!cancelled && data.pages?.length > 0) setProject(data);
        })
        .catch(() => {
          if (!cancelled) setTimeout(load, 2000);
        });
    };
    load();
    return () => { cancelled = true; };
  }, [project, setProject]);

  // Capture GitHub OAuth token from URL hash
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    const match = hash.match(/gh-token=([^&]+)/);
    if (match) {
      localStorage.setItem("gh-token", match[1]);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  return (
    <div className="h-screen flex flex-col" style={{ background: L.panelBg }}>
      {/* Top bar */}
      <header
        className="flex items-center justify-between px-3 shrink-0"
        style={{
          height: 44,
          borderBottom: `1px solid ${L.borderSubtle}`,
          background: L.panelBg,
        }}
      >
        {/* Left: Logo + project info */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div
              className="flex items-center justify-center"
              style={{
                width: 20,
                height: 20,
                borderRadius: L.radiusButton,
                background: L.brand,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                <rect x="1" y="1" width="4" height="4" rx="1" fill="white" />
                <rect x="7" y="1" width="4" height="4" rx="1" fill="white" opacity="0.5" />
                <rect x="1" y="7" width="4" height="4" rx="1" fill="white" opacity="0.5" />
                <rect x="7" y="7" width="4" height="4" rx="1" fill="white" opacity="0.3" />
              </svg>
            </div>
            <h1
              className="text-[13px] tracking-[-0.2px]"
              style={{ fontWeight: 590, color: L.textPrimary }}
            >
              Flow Canvas
            </h1>
          </div>
          {project && (
            <>
              <div style={{ width: 1, height: 16, background: L.borderDefault }} />
              <span
                className="text-[12px]"
                style={{ fontWeight: 510, color: L.textTertiary }}
              >
                {project.name}
              </span>
              <span
                className="text-[10px]"
                style={{
                  background: L.inputBg,
                  borderRadius: 2,
                  padding: "0 6px",
                  color: L.textQuaternary,
                }}
              >
                {project.pages.length} pages
              </span>
              {devServerLoading && (
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{
                    border: `1px solid rgba(113,112,255,0.3)`,
                    borderRadius: 2,
                    padding: "0 6px",
                    color: L.accent,
                  }}
                >
                  <span
                    className="animate-pulse"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: L.accent,
                    }}
                  />
                  Building...
                </span>
              )}
              {devServerReady && (
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{
                    border: "1px solid rgba(39,166,68,0.3)",
                    borderRadius: 2,
                    padding: "0 6px",
                    color: "#27a644",
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#27a644" }} />
                  Live
                </span>
              )}
              {devServerError && (
                <span
                  className="flex items-center gap-1 text-[10px]"
                  style={{
                    border: "1px solid rgba(229,72,77,0.3)",
                    borderRadius: 2,
                    padding: "0 6px",
                    color: "#e5484d",
                  }}
                  title={devServerError}
                >
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#e5484d" }} />
                  Build failed
                </span>
              )}
            </>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {project && (
            <>
              {/* View controls */}
              <div className="flex items-center gap-0.5 mr-1">
                <ToolbarButton active={isLayerPanelOpen} onClick={toggleLayerPanel}>
                  <Layers className="h-3 w-3" />
                  Layers
                </ToolbarButton>
                <ToolbarButton active={isDesignPanelOpen} onClick={toggleDesignPanel}>
                  <Palette className="h-3 w-3" />
                  Design System
                </ToolbarButton>
                <ToolbarButton active={isAnnotationPanelOpen} onClick={toggleAnnotationPanel}>
                  <MessageSquare className="h-3 w-3" />
                  Notes
                  {annotations.length > 0 && (
                    <span
                      className="text-[9px] ml-0.5"
                      style={{
                        background: "rgba(113,112,255,0.2)",
                        color: L.accent,
                        borderRadius: "9px",
                        padding: "0 4px",
                        fontWeight: 510,
                      }}
                    >
                      {annotations.length}
                    </span>
                  )}
                </ToolbarButton>
              </div>

              <div style={{ width: 1, height: 16, background: L.borderSubtle }} />

              {/* Viewport toggle */}
              <div
                className="flex items-center gap-0.5 mx-1"
                style={{
                  background: L.inputBg,
                  borderRadius: L.radiusButton,
                  padding: 2,
                }}
              >
                {([
                  { key: "desktop" as ViewportSize, icon: <Monitor className="h-3 w-3" />, label: "Desktop" },
                  { key: "tablet" as ViewportSize, icon: <Tablet className="h-3 w-3" />, label: "Tablet" },
                  { key: "mobile" as ViewportSize, icon: <Smartphone className="h-3 w-3" />, label: "Mobile" },
                ]).map(({ key, icon, label }) => (
                  <button
                    key={key}
                    className="p-1 transition-colors"
                    style={{
                      borderRadius: 4,
                      background: previewViewport === key ? "rgba(255,255,255,0.1)" : "transparent",
                      color: previewViewport === key ? L.textPrimary : L.textQuaternary,
                    }}
                    onMouseEnter={(e) => {
                      if (previewViewport !== key) {
                        e.currentTarget.style.color = L.textSecondary;
                        e.currentTarget.style.background = L.surfaceHover;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (previewViewport !== key) {
                        e.currentTarget.style.color = L.textQuaternary;
                        e.currentTarget.style.background = "transparent";
                      }
                    }}
                    onClick={() => setPreviewViewport(key)}
                    title={label}
                  >
                    {icon}
                  </button>
                ))}
              </div>

              <div style={{ width: 1, height: 16, background: L.borderSubtle }} />

              {/* Actions */}
              <div className="flex items-center gap-0.5 mx-1">
                <ToolbarButton onClick={() => setAiModalOpen(true)}>
                  <Sparkles className="h-3 w-3" />
                  AI
                </ToolbarButton>
                <ToolbarButton onClick={() => setExportModalOpen(true)}>
                  <FileText className="h-3 w-3" />
                  Export
                </ToolbarButton>
                <ToolbarButton onClick={() => setPublishModalOpen(true)}>
                  <GitBranch className="h-3 w-3" style={{ color: L.accent }} />
                  <span style={{ color: L.accent }}>Publish</span>
                </ToolbarButton>
              </div>

              <div style={{ width: 1, height: 16, background: L.borderSubtle }} />

              <button
                className="flex items-center justify-center transition-colors"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: L.radiusButton,
                  color: L.textQuaternary,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = L.surfaceHover; e.currentTarget.style.color = L.textSecondary; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = L.textQuaternary; }}
                onClick={reset}
                title="Reset project"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </>
          )}
          <ImportDialog />
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div
          className="px-4 py-2 text-sm"
          style={{
            background: "rgba(229,72,77,0.1)",
            borderBottom: "1px solid rgba(229,72,77,0.2)",
            color: "#e5484d",
          }}
        >
          {error}
        </div>
      )}

      {/* Main content */}
      <div className="relative flex-1 overflow-hidden">
        {/* Canvas takes full area */}
        <FlowCanvas />
        {/* Side panels overlay */}
        <div className="absolute inset-y-0 left-0 flex pointer-events-none z-10">
          <div className="pointer-events-auto"><LayerPanel /></div>
          <div className="pointer-events-auto"><DesignPanel /></div>
        </div>
        <div className="absolute inset-y-0 right-0 flex pointer-events-none z-10">
          {inspectedElement && <div className="pointer-events-auto"><InspectorPanel /></div>}
          <div className="pointer-events-auto"><AnnotationPanel /></div>
        </div>
      </div>

      {/* Modals */}
      <ExportModal />
      <AiModal />
      <PublishModal />
    </div>
  );
}
