/**
 * Converts React/Next.js page code into a simplified HTML preview.
 * This is a best-effort renderer that parses JSX structure and
 * generates static HTML with Tailwind CSS for visual preview.
 */

interface ParsedElement {
  tag: string;
  className: string;
  text: string;
  children: ParsedElement[];
  props: Record<string, string>;
}

/**
 * Generate a complete HTML document for iframe preview
 */
export function generatePreviewHTML(
  code: string,
  cssVars?: string | null,
  pageId?: string
): string {
  const elements = parseJSXToElements(code);
  const bodyHTML = elementsToHTML(elements);

  // Extract inline styles from CSS vars
  const cssVarBlock = cssVars ? extractCSSVarBlock(cssVars) : getDefaultCSSVars();

  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"><\/script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            border: 'hsl(var(--border))',
            input: 'hsl(var(--input))',
            ring: 'hsl(var(--ring))',
            background: 'hsl(var(--background))',
            foreground: 'hsl(var(--foreground))',
            primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
            secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
            destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
            muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
            accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
            popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
            card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
          },
          borderRadius: {
            lg: 'var(--radius)',
            md: 'calc(var(--radius) - 2px)',
            sm: 'calc(var(--radius) - 4px)',
          },
        },
      },
    }
  <\/script>
  <style>
    ${cssVarBlock}
    * { border-color: hsl(var(--border)); }
    body { background: hsl(var(--background)); color: hsl(var(--foreground)); font-family: system-ui, -apple-system, sans-serif; margin: 0; }
    /* Inspector overlay */
    [data-inspector-hover] { outline: 2px solid #3b82f6 !important; outline-offset: 1px; cursor: pointer; }
    [data-inspector-selected] { outline: 2px solid #f59e0b !important; outline-offset: 1px; }
  </style>
</head>
<body>
  ${bodyHTML}
  <script>
    // Element inspector messaging
    document.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const el = e.target;
      // Remove previous selection
      document.querySelectorAll('[data-inspector-selected]').forEach(
        n => n.removeAttribute('data-inspector-selected')
      );
      el.setAttribute('data-inspector-selected', 'true');
      // Send selection info to parent
      window.parent.postMessage({
        type: 'element-selected',
        data: {
          tagName: el.tagName.toLowerCase(),
          className: el.className,
          textContent: el.textContent?.slice(0, 100) || '',
          rect: el.getBoundingClientRect(),
          computedStyle: {
            color: getComputedStyle(el).color,
            backgroundColor: getComputedStyle(el).backgroundColor,
            fontSize: getComputedStyle(el).fontSize,
            fontWeight: getComputedStyle(el).fontWeight,
            padding: getComputedStyle(el).padding,
            margin: getComputedStyle(el).margin,
            borderRadius: getComputedStyle(el).borderRadius,
          }
        }
      }, '*');
    }, true);

    // Hover highlighting
    document.addEventListener('mouseover', (e) => {
      document.querySelectorAll('[data-inspector-hover]').forEach(
        n => n.removeAttribute('data-inspector-hover')
      );
      e.target.setAttribute('data-inspector-hover', 'true');
    });
    document.addEventListener('mouseout', (e) => {
      e.target.removeAttribute('data-inspector-hover');
    });

    // Report link element positions to parent after load
    function reportLinkPositions() {
      const links = document.querySelectorAll('a[href^="/"]');
      const positions = [];
      links.forEach((a) => {
        const rect = a.getBoundingClientRect();
        positions.push({
          href: a.getAttribute('href'),
          label: a.textContent?.trim()?.slice(0, 50) || a.getAttribute('href'),
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          width: rect.width,
          height: rect.height,
        });
      });
      window.parent.postMessage({ type: 'link-positions', pageId: '${pageId || ""}', positions }, '*');
    }
    // Run after DOM is ready and styles are applied
    if (document.readyState === 'complete') {
      setTimeout(reportLinkPositions, 100);
    } else {
      window.addEventListener('load', () => setTimeout(reportLinkPositions, 100));
    }

    // Also respond to parent requesting positions
    window.addEventListener('message', (e) => {
      if (e.data?.type === 'request-link-positions') {
        reportLinkPositions();
      }
    });

    // Listen for style edits from parent
    window.addEventListener('message', (e) => {
      if (e.data?.type === 'update-style') {
        const selected = document.querySelector('[data-inspector-selected]');
        if (selected) {
          const { property, value } = e.data;
          selected.style[property] = value;
        }
      }
      if (e.data?.type === 'update-text') {
        const selected = document.querySelector('[data-inspector-selected]');
        if (selected) {
          selected.textContent = e.data.value;
        }
      }
      if (e.data?.type === 'update-css-var') {
        const { name, value } = e.data;
        document.documentElement.style.setProperty(name, value);
      }
    });
  <\/script>
</body>
</html>`;
}

function getDefaultCSSVars(): string {
  return `
    :root {
      --background: 0 0% 7%;
      --foreground: 0 0% 98%;
      --card: 0 0% 12%;
      --card-foreground: 0 0% 98%;
      --popover: 0 0% 12%;
      --popover-foreground: 0 0% 98%;
      --primary: 0 0% 90%;
      --primary-foreground: 0 0% 12%;
      --secondary: 0 0% 18%;
      --secondary-foreground: 0 0% 98%;
      --muted: 0 0% 18%;
      --muted-foreground: 0 0% 55%;
      --accent: 0 0% 18%;
      --accent-foreground: 0 0% 98%;
      --destructive: 0 72% 51%;
      --destructive-foreground: 0 0% 98%;
      --border: 0 0% 20%;
      --input: 0 0% 20%;
      --ring: 0 0% 40%;
      --radius: 0.625rem;
    }
  `;
}

function extractCSSVarBlock(css: string): string {
  // Extract :root and .dark blocks
  const blocks: string[] = [];
  const rootMatch = css.match(/:root\s*\{([^}]+)\}/);
  if (rootMatch) blocks.push(`:root { ${rootMatch[1]} }`);
  const darkMatch = css.match(/\.dark\s*\{([^}]+)\}/);
  if (darkMatch) blocks.push(`.dark { ${darkMatch[1]} }`);
  return blocks.length > 0 ? blocks.join("\n") : getDefaultCSSVars();
}

/**
 * Parse JSX-like code into a simplified element tree
 */
function parseJSXToElements(code: string): ParsedElement[] {
  const elements: ParsedElement[] = [];

  // Strip imports, exports, type definitions, hooks
  let jsx = code
    .replace(/^import\s+.*$/gm, "")
    .replace(/^export\s+(default\s+)?/gm, "")
    .replace(/^(interface|type)\s+[\s\S]*?\n\}/gm, "")
    .replace(/const\s+\w+\s*=\s*use\w+\([^)]*\);?/g, "")
    .replace(/const\s+\[\w+,\s*\w+\]\s*=\s*use\w+\([^)]*\);?/g, "");

  // Find the return statement's JSX
  const returnMatch = jsx.match(/return\s*\(\s*([\s\S]*)\s*\)\s*;?\s*\}?\s*$/);
  if (returnMatch) {
    jsx = returnMatch[1];
  } else {
    // Try arrow function implicit return
    const arrowMatch = jsx.match(/=>\s*\(\s*([\s\S]*)\s*\)\s*;?\s*$/);
    if (arrowMatch) {
      jsx = arrowMatch[1];
    }
  }

  // Convert JSX to HTML-like structure
  const html = jsxToHTML(jsx);
  elements.push({
    tag: "div",
    className: "",
    text: "",
    children: [],
    props: { innerHTML: html },
  });

  return elements;
}

/**
 * Convert JSX string to HTML string with best-effort translation
 */
function jsxToHTML(jsx: string): string {
  let html = jsx;

  // Replace className with class
  html = html.replace(/className=/g, "class=");

  // Replace JSX expressions with placeholders
  // Handle {variable} text interpolations
  html = html.replace(/\{(\w+)\}/g, '<span class="text-muted-foreground italic text-sm">[$1]</span>');

  // Handle complex JSX expressions like {items.map(...)}
  html = html.replace(
    /\{[\w.]+\.map\s*\([^)]*\)\s*=>\s*\(([\s\S]*?)\)\s*\)\}/g,
    (_, inner) => {
      const itemHTML = jsxToHTML(inner);
      return itemHTML + itemHTML; // Show 2 items as preview
    }
  );

  // Remove remaining complex expressions
  html = html.replace(/\{[\s\S]*?\}/g, "");

  // Replace self-closing component tags with div placeholders
  html = html.replace(
    /<([A-Z][\w.]*)\s*([^>]*?)\/>/g,
    (_, name, attrs) => {
      const cls = extractClassFromAttrs(attrs);
      const displayName = name.replace(/\./g, " ");
      return `<div class="border border-dashed border-muted-foreground/30 rounded-md p-3 ${cls}"><span class="text-xs text-muted-foreground">${displayName}</span></div>`;
    }
  );

  // Replace opening component tags
  html = html.replace(
    /<([A-Z][\w.]*)\s*([^>]*)>/g,
    (_, name, attrs) => {
      const cls = extractClassFromAttrs(attrs);
      const tag = componentToTag(name);
      // Preserve href for Link/a elements
      const hrefMatch = attrs.match(/href\s*=\s*["']([^"']+)["']/);
      const hrefAttr = hrefMatch ? ` href="${hrefMatch[1]}"` : "";
      return `<${tag} class="${cls}"${hrefAttr} data-component="${name}">`;
    }
  );

  // Replace closing component tags
  html = html.replace(/<\/([A-Z][\w.]*)\s*>/g, (_, name) => {
    const tag = componentToTag(name);
    return `</${tag}>`;
  });

  // Clean up template literals in class names
  html = html.replace(/class="\$\{[^}]*\}"/g, 'class=""');
  html = html.replace(
    /class=\{`([^`]*)`\}/g,
    (_, cls) => `class="${cls.replace(/\$\{[^}]*\}/g, "")}"`
  );
  html = html.replace(/class=\{[^}]+\}/g, 'class=""');

  // Replace Image with img placeholder
  html = html.replace(
    /<img\s+([^>]*)>/gi,
    '<div class="bg-muted rounded flex items-center justify-center h-32 w-full"><span class="text-xs text-muted-foreground">Image</span></div>'
  );

  return html;
}

function extractClassFromAttrs(attrs: string): string {
  const classMatch = attrs.match(/class(?:Name)?=["']([^"']+)["']/);
  if (classMatch) return classMatch[1];
  const templateMatch = attrs.match(/class(?:Name)?=\{`([^`]+)`\}/);
  if (templateMatch) return templateMatch[1].replace(/\$\{[^}]*\}/g, "");
  return "";
}

function componentToTag(name: string): string {
  const mapping: Record<string, string> = {
    Link: "a",
    Button: "button",
    Input: "input",
    Form: "form",
    Card: "div",
    CardHeader: "div",
    CardContent: "div",
    CardFooter: "div",
    CardTitle: "h3",
    CardDescription: "p",
    Dialog: "div",
    DialogContent: "div",
    DialogHeader: "div",
    DialogTitle: "h2",
    DialogDescription: "p",
    Header: "header",
    Footer: "footer",
    Nav: "nav",
    Sidebar: "aside",
    Main: "main",
    Section: "section",
    Container: "div",
    Heading: "h2",
    Text: "p",
    Paragraph: "p",
    Span: "span",
    Label: "label",
    Select: "select",
    Textarea: "textarea",
  };

  const baseName = name.split(".").pop() || name;
  return mapping[baseName] || "div";
}

function elementsToHTML(elements: ParsedElement[]): string {
  return elements
    .map((el) => {
      if (el.props.innerHTML) {
        return el.props.innerHTML;
      }
      const children =
        el.children.length > 0
          ? elementsToHTML(el.children)
          : el.text;
      return `<${el.tag} class="${el.className}">${children}</${el.tag}>`;
    })
    .join("\n");
}
