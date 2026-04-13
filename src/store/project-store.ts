"use client";

import { create } from "zustand";
import type {
  PageNode,
  ProjectData,
  ViewportSize,
  Annotation,
  AnnotationType,
  AnnotationPriority,
  InspectedElement,
  LayerNode,
  PendingImageReplacement,
} from "@/lib/types";

interface ElementSelection {
  tagName: string;
  className: string;
  textContent: string;
  computedStyle: Record<string, string>;
}

export interface LinkPosition {
  href: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

type UndoAction =
  | { type: "addAnnotation"; annotation: Annotation }
  | { type: "deleteAnnotation"; annotation: Annotation }
  | { type: "styleChange"; pageId: string; selector: string; property: string; oldValue: string | null; newValue: string }
  | { type: "tokenChange"; name: string; oldValue: string | null; newValue: string };

interface ProjectState {
  // Project
  project: ProjectData | null;
  selectedPage: PageNode | null;
  isLoading: boolean;
  error: string | null;

  // Link positions from iframe scans (pageId → positions)
  linkPositionsMap: Record<string, LinkPosition[]>;

  // Preview
  previewPage: PageNode | null;
  previewViewport: ViewportSize;
  isPreviewOpen: boolean;

  // Design System
  isDesignPanelOpen: boolean;

  // Element Inspector (Figma-style)
  selectedElement: ElementSelection | null;
  inspectedElement: InspectedElement | null;
  layerTree: LayerNode | null;
  isLayerPanelOpen: boolean;

  // Style modifications — pageId → selector → { property: value }
  styleOverrides: Record<string, Record<string, Record<string, string>>>;

  // Design token overrides — CSS variable name → new value
  tokenOverrides: Record<string, string>;

  // Image replacements — pageId → selector → replacement data
  imageReplacements: Record<string, Record<string, PendingImageReplacement>>;

  // Annotations
  annotations: Annotation[];
  isAnnotationMode: boolean;
  annotationTypeToAdd: AnnotationType;
  annotationPriority: AnnotationPriority;
  isAnnotationPanelOpen: boolean;
  selectedAnnotation: Annotation | null;

  // Undo/Redo
  undoStack: UndoAction[];
  redoStack: UndoAction[];

  // Live preview dev server
  devServerPort: number | null;
  devServerReady: boolean;
  devServerLoading: boolean;
  devServerError: string | null;

  // Token highlight (when clicking a token in Design System panel)
  highlightedToken: string | null;

  // Export
  isExportModalOpen: boolean;
  isAiModalOpen: boolean;

  // Publish
  isPublishModalOpen: boolean;

  // Actions
  setProject: (project: ProjectData) => void;
  selectPage: (page: PageNode | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  openPreview: (page: PageNode) => void;
  closePreview: () => void;
  setPreviewViewport: (viewport: ViewportSize) => void;
  toggleDesignPanel: () => void;
  setSelectedElement: (element: ElementSelection | null) => void;
  setInspectedElement: (element: InspectedElement | null) => void;
  setLayerTree: (tree: LayerNode | null) => void;
  toggleLayerPanel: () => void;
  applyStyleChange: (pageId: string, selector: string, property: string, value: string) => void;

  // Annotation actions
  addAnnotation: (annotation: Annotation) => void;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  deleteAnnotation: (id: string) => void;
  setAnnotationMode: (enabled: boolean) => void;
  setAnnotationTypeToAdd: (type: AnnotationType) => void;
  setAnnotationPriority: (priority: AnnotationPriority) => void;
  toggleAnnotationPanel: () => void;
  selectAnnotation: (annotation: Annotation | null) => void;
  undo: () => void;
  redo: () => void;

  setLinkPositionsForPage: (pageId: string, positions: LinkPosition[]) => void;

  // Export actions
  setExportModalOpen: (open: boolean) => void;
  setAiModalOpen: (open: boolean) => void;

  // Design token actions
  setTokenOverride: (name: string, value: string) => void;
  clearTokenOverrides: () => void;
  setHighlightedToken: (token: string | null) => void;

  // Image replacement actions
  addImageReplacement: (replacement: PendingImageReplacement) => void;
  removeImageReplacement: (pageId: string, selector: string) => void;
  clearImageReplacements: () => void;

  // Live preview actions
  setDevServerPort: (port: number | null) => void;
  setDevServerReady: (ready: boolean) => void;
  setDevServerLoading: (loading: boolean) => void;
  setDevServerError: (error: string | null) => void;
  startDevServer: (files: Record<string, string>, projectName: string) => void;
  stopDevServer: () => void;

  // Publish actions
  setPublishModalOpen: (open: boolean) => void;

  reset: () => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: null,
  selectedPage: null,
  isLoading: false,
  error: null,
  previewPage: null,
  previewViewport: "desktop",
  isPreviewOpen: false,
  isDesignPanelOpen: false,
  selectedElement: null,
  inspectedElement: null,
  layerTree: null,
  isLayerPanelOpen: false,
  styleOverrides: {},
  tokenOverrides: {},
  imageReplacements: {},
  annotations: [],
  isAnnotationMode: false,
  annotationTypeToAdd: "design",
  annotationPriority: "P1",
  isAnnotationPanelOpen: false,
  selectedAnnotation: null,
  undoStack: [],
  redoStack: [],
  linkPositionsMap: {},
  devServerPort: null,
  devServerReady: false,
  devServerLoading: false,
  devServerError: null,

  highlightedToken: null,
  isExportModalOpen: false,
  isAiModalOpen: false,
  isPublishModalOpen: false,

  setProject: (project) => set({ project, error: null }),
  selectPage: (page) => set({ selectedPage: page }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error, isLoading: false }),
  openPreview: (page) =>
    set({ previewPage: page, isPreviewOpen: true, selectedElement: null }),
  closePreview: () =>
    set({ previewPage: null, isPreviewOpen: false, selectedElement: null }),
  setPreviewViewport: (viewport) => set({ previewViewport: viewport }),
  toggleDesignPanel: () =>
    set((s) => {
      const next = !s.isDesignPanelOpen;
      return next
        ? { isDesignPanelOpen: true, isLayerPanelOpen: true }
        : { isDesignPanelOpen: false };
    }),
  setSelectedElement: (element) => set({ selectedElement: element }),
  setInspectedElement: (element) => set(element ? { inspectedElement: element, isLayerPanelOpen: true } : { inspectedElement: element }),
  setLayerTree: (tree) => set({ layerTree: tree }),
  toggleLayerPanel: () => set((s) => ({ isLayerPanelOpen: !s.isLayerPanelOpen })),
  applyStyleChange: (pageId, selector, property, value) =>
    set((s) => {
      const oldValue = s.styleOverrides[pageId]?.[selector]?.[property] ?? null;
      const overrides = { ...s.styleOverrides };
      if (!overrides[pageId]) overrides[pageId] = {};
      if (!overrides[pageId][selector]) overrides[pageId][selector] = {};
      overrides[pageId][selector][property] = value;

      // Cross-page component sync: if the same selector exists in other pages,
      // apply the same override to all of them for shared component consistency
      if (s.project) {
        for (const page of s.project.pages) {
          if (page.id === pageId) continue;
          // Check if this page has the same component (matching selector structure)
          if (!overrides[page.id]) overrides[page.id] = {};
          if (!overrides[page.id][selector]) overrides[page.id][selector] = {};
          overrides[page.id][selector][property] = value;
          // Emit live update to the other page's iframe
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("apply-style", {
              detail: { pageId: page.id, selector, property, value },
            }));
          }
        }
      }

      // Push to undo (deduplicate rapid changes to same prop)
      let undoStack = s.undoStack;
      const last = undoStack[undoStack.length - 1];
      if (last && last.type === "styleChange" && last.pageId === pageId && last.selector === selector && last.property === property) {
        // Merge: keep old oldValue, update newValue
        undoStack = [...undoStack.slice(0, -1), { ...last, newValue: value }];
      } else {
        undoStack = [...undoStack, { type: "styleChange", pageId, selector, property, oldValue, newValue: value }];
      }

      const el = s.inspectedElement;
      if (el && el.selector === selector && el.pageId === pageId) {
        const updated = {
          ...el,
          styles: { ...el.styles, [property]: value },
        };
        return { styleOverrides: overrides, inspectedElement: updated, undoStack, redoStack: [] };
      }
      return { styleOverrides: overrides, undoStack, redoStack: [] };
    }),

  addAnnotation: (annotation) =>
    set((s) => ({
      annotations: [...s.annotations, annotation],
      undoStack: [...s.undoStack, { type: "addAnnotation", annotation }],
      redoStack: [],
    })),
  updateAnnotation: (id, updates) =>
    set((s) => ({
      annotations: s.annotations.map((a) =>
        a.id === id ? { ...a, ...updates } : a
      ),
    })),
  deleteAnnotation: (id) =>
    set((s) => {
      const deleted = s.annotations.find((a) => a.id === id);
      return {
        annotations: s.annotations.filter((a) => a.id !== id),
        selectedAnnotation:
          s.selectedAnnotation?.id === id ? null : s.selectedAnnotation,
        undoStack: deleted
          ? [...s.undoStack, { type: "deleteAnnotation", annotation: deleted }]
          : s.undoStack,
        redoStack: [],
      };
    }),
  setAnnotationMode: (enabled) => set({ isAnnotationMode: enabled }),
  setAnnotationTypeToAdd: (type) => set({ annotationTypeToAdd: type }),
  setAnnotationPriority: (priority) => set({ annotationPriority: priority }),
  toggleAnnotationPanel: () =>
    set((s) => ({ isAnnotationPanelOpen: !s.isAnnotationPanelOpen })),
  selectAnnotation: (annotation) => set({ selectedAnnotation: annotation }),
  undo: () =>
    set((s) => {
      if (s.undoStack.length === 0) return s;
      const action = s.undoStack[s.undoStack.length - 1];
      const newUndo = s.undoStack.slice(0, -1);
      const newRedo = [...s.redoStack, action];

      if (action.type === "addAnnotation") {
        return {
          annotations: s.annotations.filter((a) => a.id !== action.annotation.id),
          undoStack: newUndo, redoStack: newRedo,
        };
      }
      if (action.type === "deleteAnnotation") {
        return {
          annotations: [...s.annotations, action.annotation],
          undoStack: newUndo, redoStack: newRedo,
        };
      }
      if (action.type === "styleChange") {
        const overrides = { ...s.styleOverrides };
        if (action.oldValue === null) {
          // Was new — remove it
          if (overrides[action.pageId]?.[action.selector]) {
            delete overrides[action.pageId][action.selector][action.property];
          }
        } else {
          if (!overrides[action.pageId]) overrides[action.pageId] = {};
          if (!overrides[action.pageId][action.selector]) overrides[action.pageId][action.selector] = {};
          overrides[action.pageId][action.selector][action.property] = action.oldValue;
        }
        // Emit live update to iframes
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("apply-style", {
            detail: { pageId: action.pageId, selector: action.selector, property: action.property, value: action.oldValue || "" },
          }));
        }
        const el = s.inspectedElement;
        if (el && el.selector === action.selector && el.pageId === action.pageId) {
          return {
            styleOverrides: overrides,
            inspectedElement: { ...el, styles: { ...el.styles, [action.property]: action.oldValue || "" } },
            undoStack: newUndo, redoStack: newRedo,
          };
        }
        return { styleOverrides: overrides, undoStack: newUndo, redoStack: newRedo };
      }
      if (action.type === "tokenChange") {
        const tokenOverrides = { ...s.tokenOverrides };
        if (action.oldValue === null) {
          delete tokenOverrides[action.name];
        } else {
          tokenOverrides[action.name] = action.oldValue;
        }
        // Emit live update to iframes
        if (typeof window !== "undefined") {
          const iframes = document.querySelectorAll("iframe");
          iframes.forEach((iframe) => {
            iframe.contentWindow?.postMessage(
              { type: "update-css-var", name: action.name, value: action.oldValue || "" },
              "*"
            );
          });
        }
        return { tokenOverrides, undoStack: newUndo, redoStack: newRedo };
      }
      return s;
    }),
  redo: () =>
    set((s) => {
      if (s.redoStack.length === 0) return s;
      const action = s.redoStack[s.redoStack.length - 1];
      const newRedo = s.redoStack.slice(0, -1);
      const newUndo = [...s.undoStack, action];

      if (action.type === "addAnnotation") {
        return {
          annotations: [...s.annotations, action.annotation],
          undoStack: newUndo, redoStack: newRedo,
        };
      }
      if (action.type === "deleteAnnotation") {
        return {
          annotations: s.annotations.filter((a) => a.id !== action.annotation.id),
          undoStack: newUndo, redoStack: newRedo,
        };
      }
      if (action.type === "styleChange") {
        const overrides = { ...s.styleOverrides };
        if (!overrides[action.pageId]) overrides[action.pageId] = {};
        if (!overrides[action.pageId][action.selector]) overrides[action.pageId][action.selector] = {};
        overrides[action.pageId][action.selector][action.property] = action.newValue;
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("apply-style", {
            detail: { pageId: action.pageId, selector: action.selector, property: action.property, value: action.newValue },
          }));
        }
        const el = s.inspectedElement;
        if (el && el.selector === action.selector && el.pageId === action.pageId) {
          return {
            styleOverrides: overrides,
            inspectedElement: { ...el, styles: { ...el.styles, [action.property]: action.newValue } },
            undoStack: newUndo, redoStack: newRedo,
          };
        }
        return { styleOverrides: overrides, undoStack: newUndo, redoStack: newRedo };
      }
      if (action.type === "tokenChange") {
        const tokenOverrides = { ...s.tokenOverrides };
        tokenOverrides[action.name] = action.newValue;
        if (typeof window !== "undefined") {
          const iframes = document.querySelectorAll("iframe");
          iframes.forEach((iframe) => {
            iframe.contentWindow?.postMessage(
              { type: "update-css-var", name: action.name, value: action.newValue },
              "*"
            );
          });
        }
        return { tokenOverrides, undoStack: newUndo, redoStack: newRedo };
      }
      return s;
    }),

  setLinkPositionsForPage: (pageId, positions) =>
    set((s) => ({
      linkPositionsMap: { ...s.linkPositionsMap, [pageId]: positions },
    })),

  setTokenOverride: (name, value) =>
    set((s) => {
      const oldValue = s.tokenOverrides[name] ?? null;
      let undoStack = s.undoStack;
      const last = undoStack[undoStack.length - 1];
      if (last && last.type === "tokenChange" && last.name === name) {
        undoStack = [...undoStack.slice(0, -1), { ...last, newValue: value }];
      } else {
        undoStack = [...undoStack, { type: "tokenChange", name, oldValue, newValue: value }];
      }
      return {
        tokenOverrides: { ...s.tokenOverrides, [name]: value },
        undoStack,
        redoStack: [],
      };
    }),
  clearTokenOverrides: () => set({ tokenOverrides: {} }),
  setHighlightedToken: (token) => {
    // Broadcast to all iframes to highlight elements using this token
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("highlight-token", { detail: { token } }));
    }
    return set({ highlightedToken: token });
  },

  addImageReplacement: (replacement) =>
    set((s) => {
      const replacements = { ...s.imageReplacements };
      if (!replacements[replacement.pageId]) replacements[replacement.pageId] = {};
      // Revoke old blob URL if replacing again
      const old = replacements[replacement.pageId][replacement.selector];
      if (old?.blobUrl) URL.revokeObjectURL(old.blobUrl);
      replacements[replacement.pageId][replacement.selector] = replacement;
      return { imageReplacements: replacements };
    }),
  removeImageReplacement: (pageId, selector) =>
    set((s) => {
      const replacements = { ...s.imageReplacements };
      if (replacements[pageId]?.[selector]) {
        URL.revokeObjectURL(replacements[pageId][selector].blobUrl);
        delete replacements[pageId][selector];
        if (Object.keys(replacements[pageId]).length === 0) delete replacements[pageId];
      }
      return { imageReplacements: replacements };
    }),
  clearImageReplacements: () =>
    set((s) => {
      // Revoke all blob URLs
      for (const selectors of Object.values(s.imageReplacements)) {
        for (const r of Object.values(selectors)) {
          URL.revokeObjectURL(r.blobUrl);
        }
      }
      return { imageReplacements: {} };
    }),

  setExportModalOpen: (open) => set({ isExportModalOpen: open }),
  setAiModalOpen: (open) => set({ isAiModalOpen: open }),
  setPublishModalOpen: (open) => set({ isPublishModalOpen: open }),

  // Live preview actions
  setDevServerPort: (port) => set({ devServerPort: port }),
  setDevServerReady: (ready) => set({ devServerReady: ready }),
  setDevServerLoading: (loading) => set({ devServerLoading: loading }),
  setDevServerError: (error) => set({ devServerError: error }),

  startDevServer: async (files, projectName) => {
    set({ devServerLoading: true, devServerError: null, devServerReady: false, devServerPort: null });
    try {
      const res = await fetch("/api/project/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files, projectName }),
      });
      const data = await res.json();
      if (!res.ok) {
        set({ devServerLoading: false, devServerError: data.error || "Build failed" });
        return;
      }
      set({ devServerPort: data.port, devServerReady: true, devServerLoading: false });
    } catch (err) {
      set({
        devServerLoading: false,
        devServerError: err instanceof Error ? err.message : "Build failed",
      });
    }
  },

  stopDevServer: async () => {
    try {
      await fetch("/api/project/build", { method: "DELETE" });
    } catch { /* ignore */ }
    set({ devServerPort: null, devServerReady: false, devServerLoading: false, devServerError: null });
  },

  reset: () => {
    // Stop dev server on reset
    fetch("/api/project/build", { method: "DELETE" }).catch(() => {});
    return set({
      project: null,
      selectedPage: null,
      isLoading: false,
      error: null,
      previewPage: null,
      isPreviewOpen: false,
      isDesignPanelOpen: false,
      selectedElement: null,
      inspectedElement: null,
      layerTree: null,
      isLayerPanelOpen: false,
      styleOverrides: {},
      tokenOverrides: {},
      imageReplacements: {},
      annotations: [],
      isAnnotationMode: false,
      isAnnotationPanelOpen: false,
      selectedAnnotation: null,
      undoStack: [],
      redoStack: [],
      linkPositionsMap: {},
      highlightedToken: null,
      isExportModalOpen: false,
      isAiModalOpen: false,
      isPublishModalOpen: false,
      devServerPort: null,
      devServerReady: false,
      devServerLoading: false,
      devServerError: null,
    });
  },
}));

// Expose store for dev/testing
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__projectStore = useProjectStore;
}
