export interface LinkInfo {
  href: string;
  label: string; // text of the linking element (button text, link text, etc.)
}

export interface PageNode {
  id: string;
  route: string;
  filePath: string;
  components: string[];
  links: string[]; // routes this page navigates to (kept for compat)
  linkDetails: LinkInfo[]; // enriched link info with labels
  code: string;
}

export interface DesignToken {
  name: string;
  value: string;
  category: "color" | "spacing" | "typography" | "radius" | "other";
  source: string;
}

export interface DesignSystem {
  colors: DesignToken[];
  typography: DesignToken[];
  spacing: DesignToken[];
  radius: DesignToken[];
  componentLibrary: string | null;
  rawTailwindConfig: string | null;
  rawCssVars: string | null;
}

export interface ProjectData {
  name: string;
  framework: "nextjs-app" | "nextjs-pages" | "react";
  pages: PageNode[];
  designSystem: DesignSystem;
  /** All project files for live preview build (path → content) */
  allFiles?: Record<string, string>;
}

export type ViewportSize = "mobile" | "tablet" | "desktop";

export const VIEWPORT_SIZES: Record<
  ViewportSize,
  { width: number; height: number; label: string }
> = {
  mobile: { width: 375, height: 812, label: "Mobile" },
  tablet: { width: 768, height: 1024, label: "Tablet" },
  desktop: { width: 1280, height: 800, label: "Desktop" },
};

// --- Annotations ---

export type AnnotationType =
  | "design"    // UI 변경 요청
  | "behavior"  // 기능 설명
  | "data"      // 데이터 연결
  | "flow";     // 플로우 연결

export type AnnotationPriority = "P0" | "P1" | "P2";

export interface Annotation {
  id: string;
  pageId: string;           // which page this annotation belongs to
  type: AnnotationType;
  priority: AnnotationPriority;
  comment: string;
  // Position relative to viewport (percentage-based for responsiveness)
  x: number; // 0-100 percentage
  y: number; // 0-100 percentage
  targetSelector?: string;  // closest DOM element selector
  targetRoute?: string;     // for flow type: which page it links to
  createdAt: string;
}

export const ANNOTATION_TYPE_CONFIG: Record<
  AnnotationType,
  { label: string; color: string; icon: string }
> = {
  design: { label: "Design", color: "#8b5cf6", icon: "Paintbrush" },
  behavior: { label: "Behavior", color: "#3b82f6", icon: "Zap" },
  data: { label: "Data", color: "#10b981", icon: "Database" },
  flow: { label: "Flow", color: "#f59e0b", icon: "ArrowRight" },
};

export const PRIORITY_CONFIG: Record<
  AnnotationPriority,
  { label: string; color: string }
> = {
  P0: { label: "P0 - Critical", color: "#ef4444" },
  P1: { label: "P1 - Important", color: "#f59e0b" },
  P2: { label: "P2 - Nice to have", color: "#6b7280" },
};

// --- Element Inspection (Figma-style) ---

export interface InspectedElement {
  tagName: string;
  className: string;
  id: string;
  textContent: string;
  // Position & Size (iframe coords)
  rect: { x: number; y: number; width: number; height: number };
  // Computed CSS styles organized by category
  styles: {
    // Layout
    position: string;
    display: string;
    flexDirection: string;
    flexWrap: string;
    alignItems: string;
    justifyContent: string;
    gap: string;
    // Spacing
    paddingTop: string;
    paddingRight: string;
    paddingBottom: string;
    paddingLeft: string;
    marginTop: string;
    marginRight: string;
    marginBottom: string;
    marginLeft: string;
    // Appearance
    opacity: string;
    borderRadius: string;
    overflow: string;
    // Fill
    backgroundColor: string;
    // Stroke
    borderTopWidth: string;
    borderRightWidth: string;
    borderBottomWidth: string;
    borderLeftWidth: string;
    borderColor: string;
    borderStyle: string;
    // Effects
    boxShadow: string;
    filter: string;
    backdropFilter: string;
    transform: string;
    // Typography
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    lineHeight: string;
    letterSpacing: string;
    color: string;
    textAlign: string;
    textDecoration: string;
  };
  selector: string; // CSS selector path
  pageId: string;   // which page this element belongs to
  // Image-specific (only for <img> elements)
  imageSrc?: string;
  imageAlt?: string;
  imageNaturalWidth?: number;
  imageNaturalHeight?: number;
}

export interface PendingImageReplacement {
  pageId: string;
  selector: string;
  originalSrc: string;
  newFileName: string;
  newFilePath: string;       // e.g. "public/images/hero.png"
  base64Data: string;        // full data URL
  blobUrl: string;           // for instant preview
  mimeType: string;
}

export interface LayerNode {
  tagName: string;
  className: string;
  id: string;
  text: string;           // short text preview
  selector: string;       // unique selector for this element
  children: LayerNode[];
  depth: number;
  hasChildren: boolean;
  displayName: string;    // human-readable name (component or semantic)
  isAutoLayout: boolean;  // flex or grid
  isText: boolean;        // text-only node
  isHidden: boolean;      // display:none or visibility:hidden
}

// --- Flow ---

export interface FlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: PageNode;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  animated: boolean;
}
