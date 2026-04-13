/**
 * DOM Inspector utilities — extracts element info and layer tree from iframe DOM.
 * Core of the "design = code" philosophy: everything comes from real rendered code.
 */
import type { InspectedElement, LayerNode } from "./types";

const STYLE_PROPS = [
  "position", "display",
  "flexDirection", "flexWrap", "alignItems", "justifyContent", "gap",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
  "marginTop", "marginRight", "marginBottom", "marginLeft",
  "opacity", "borderRadius", "overflow",
  "backgroundColor",
  "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
  "borderColor", "borderStyle",
  "boxShadow", "filter", "backdropFilter", "transform",
  "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing",
  "color", "textAlign", "textDecoration",
] as const;

/** Build a unique CSS selector for an element */
function buildSelector(el: Element): string {
  const parts: string[] = [];
  let current: Element | null = el;
  while (current && current !== current.ownerDocument.body) {
    let part = current.tagName.toLowerCase();
    if (current.id) {
      part += `#${current.id}`;
      parts.unshift(part);
      break;
    }
    // Use nth-child for disambiguation
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (c) => c.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const idx = siblings.indexOf(current) + 1;
        part += `:nth-of-type(${idx})`;
      }
    }
    parts.unshift(part);
    current = current.parentElement;
  }
  return parts.join(" > ");
}

/** Generate a human-readable display name for a DOM element */
function getDisplayName(el: Element): string {
  const tag = el.tagName.toLowerCase();

  // Check for common component-like class names
  const cls = el.className && typeof el.className === "string" ? el.className : "";

  // Check for data attributes that hint at component names
  const dataComponent = el.getAttribute("data-component") || el.getAttribute("data-testid");
  if (dataComponent) return dataComponent;

  // Use ID if available
  if (el.id) return `#${el.id}`;

  // Semantic element names
  const semanticMap: Record<string, string> = {
    nav: "Navigation",
    header: "Header",
    footer: "Footer",
    main: "Main",
    section: "Section",
    article: "Article",
    aside: "Sidebar",
    form: "Form",
    button: "Button",
    input: "Input",
    textarea: "TextArea",
    select: "Select",
    img: "Image",
    svg: "SVG",
    video: "Video",
    audio: "Audio",
    canvas: "Canvas",
    table: "Table",
    ul: "List",
    ol: "Ordered List",
    li: "List Item",
    a: "Link",
    h1: "Heading 1",
    h2: "Heading 2",
    h3: "Heading 3",
    h4: "Heading 4",
    h5: "Heading 5",
    h6: "Heading 6",
    p: "Text",
    span: "Text",
    label: "Label",
    code: "Code",
    pre: "Code Block",
  };

  if (semanticMap[tag]) return semanticMap[tag];

  // Try to extract meaningful name from classes
  if (cls) {
    // Look for BEM-like or component-like class names
    const meaningful = cls.split(" ").find(
      (c) =>
        c.length > 2 &&
        !c.startsWith("_") &&
        !/^(flex|grid|p-|m-|w-|h-|text-|bg-|border|rounded|shadow|relative|absolute|block|inline|hidden|overflow)/.test(c)
    );
    if (meaningful) {
      // Capitalize first letter
      return meaningful.charAt(0).toUpperCase() + meaningful.slice(1);
    }
  }

  // Check text content for short text nodes
  const text = el.textContent?.trim();
  if (text && text.length <= 30 && el.children.length === 0) {
    return `"${text.slice(0, 20)}${text.length > 20 ? "..." : ""}"`;
  }

  // Fallback: Container or just the tag
  const cs = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (cs && (cs.display === "flex" || cs.display === "grid")) {
    return "Container";
  }

  return tag;
}

/** Extract full computed styles for an element */
export function extractElementInfo(
  el: Element,
  pageId: string
): InspectedElement {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  const cs = win!.getComputedStyle(el);
  const rect = el.getBoundingClientRect();

  const styles: InspectedElement["styles"] = {} as InspectedElement["styles"];
  for (const prop of STYLE_PROPS) {
    (styles as Record<string, string>)[prop] = cs.getPropertyValue(
      // Convert camelCase to kebab-case for getPropertyValue
      prop.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())
    );
  }

  const result: InspectedElement = {
    tagName: el.tagName.toLowerCase(),
    className: typeof el.className === "string" ? el.className : "",
    id: el.id || "",
    textContent: el.textContent?.trim().slice(0, 100) || "",
    rect: {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    },
    styles,
    selector: buildSelector(el),
    pageId,
  };

  // Populate image-specific fields
  if (el.tagName.toLowerCase() === "img") {
    const imgEl = el as HTMLImageElement;
    result.imageSrc = imgEl.getAttribute("src") || imgEl.src;
    result.imageAlt = imgEl.alt || "";
    result.imageNaturalWidth = imgEl.naturalWidth;
    result.imageNaturalHeight = imgEl.naturalHeight;
  }

  return result;
}

/** Build layer tree from DOM, limited depth for performance */
export function buildLayerTree(
  root: Element,
  maxDepth: number = 8
): LayerNode {
  function walk(el: Element, depth: number): LayerNode | null {
    if (depth > maxDepth) return null;

    const tag = el.tagName.toLowerCase();
    // Skip script, style, meta, link tags
    if (["script", "style", "meta", "link", "noscript", "br", "hr"].includes(tag)) return null;

    const win = el.ownerDocument.defaultView;
    const cs = win?.getComputedStyle(el);
    const display = cs?.display || "";
    const visibility = cs?.visibility || "";
    const isHidden = display === "none" || visibility === "hidden";
    const isAutoLayout = display === "flex" || display === "inline-flex" || display === "grid" || display === "inline-grid";

    const children: LayerNode[] = [];
    if (depth < maxDepth) {
      for (const child of Array.from(el.children)) {
        const node = walk(child, depth + 1);
        if (node) children.push(node);
      }
    }

    const text = el.textContent?.trim().slice(0, 30) || "";
    const isText = el.children.length === 0 && text.length > 0;

    return {
      tagName: tag,
      className: typeof el.className === "string" ? el.className : "",
      id: el.id || "",
      text: isText ? text : "",
      selector: buildSelector(el),
      children,
      depth,
      hasChildren: children.length > 0,
      displayName: getDisplayName(el),
      isAutoLayout,
      isText,
      isHidden,
    };
  }

  return walk(root, 0) || {
    tagName: "body",
    className: "",
    id: "",
    text: "",
    selector: "body",
    children: [],
    depth: 0,
    hasChildren: false,
    displayName: "Body",
    isAutoLayout: false,
    isText: false,
    isHidden: false,
  };
}

/** Find an element by selector in a document */
export function findElementBySelector(
  doc: Document,
  selector: string
): Element | null {
  try {
    return doc.querySelector(selector);
  } catch {
    return null;
  }
}
