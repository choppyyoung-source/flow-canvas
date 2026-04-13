import type { PageNode, ProjectData, LinkInfo } from "./types";
import { extractDesignSystem } from "./design-tokens";
import path from "path";

/**
 * Detect framework type from file listing
 */
function detectFramework(
  files: string[]
): "nextjs-app" | "nextjs-pages" | "react" {
  const hasAppDir = files.some(
    (f) => f.includes("/app/") || f.startsWith("app/")
  );
  const hasPagesDir = files.some(
    (f) => f.includes("/pages/") || f.startsWith("pages/")
  );

  if (hasAppDir) return "nextjs-app";
  if (hasPagesDir) return "nextjs-pages";
  return "react";
}

/**
 * Check if a file is a page file
 */
function isPageFile(filePath: string, framework: string): boolean {
  const name = path.basename(filePath);
  const ext = path.extname(filePath);
  if (![".tsx", ".jsx", ".ts", ".js"].includes(ext)) return false;

  if (framework === "nextjs-app") {
    return name === "page.tsx" || name === "page.jsx" || name === "page.js" || name === "page.ts";
  }

  if (framework === "nextjs-pages") {
    const inPages =
      filePath.includes("/pages/") || filePath.startsWith("pages/");
    if (!inPages) return false;
    if (name.startsWith("_")) return false; // _app, _document
    if (filePath.includes("/api/")) return false; // API routes
    return true;
  }

  // React: look for common patterns
  return false;
}

/**
 * Extract route path from file path
 */
function extractRoute(filePath: string, framework: string): string {
  if (framework === "nextjs-app") {
    // src/app/dashboard/settings/page.tsx -> /dashboard/settings
    let route = filePath
      .replace(/^.*?app\//, "/")
      .replace(/\/page\.(tsx|jsx|ts|js)$/, "");
    if (route === "" || route === "/") return "/";
    // Handle route groups: (group)/path -> /path
    route = route.replace(/\/\([^)]+\)/g, "");
    return route || "/";
  }

  if (framework === "nextjs-pages") {
    // src/pages/dashboard/index.tsx -> /dashboard
    let route = filePath
      .replace(/^.*?pages\//, "/")
      .replace(/\.(tsx|jsx|ts|js)$/, "");
    route = route.replace(/\/index$/, "");
    return route || "/";
  }

  return "/" + path.basename(filePath, path.extname(filePath));
}

/**
 * Extract component names from source code
 */
function extractComponents(code: string): string[] {
  const components = new Set<string>();

  // Match JSX component usage: <ComponentName or <Component.Name
  const jsxRegex = /<([A-Z][a-zA-Z0-9]*(?:\.[A-Z][a-zA-Z0-9]*)?)/g;
  let match;
  while ((match = jsxRegex.exec(code)) !== null) {
    const name = match[1];
    // Skip HTML-like elements and common wrappers
    if (!["React", "Fragment"].includes(name)) {
      components.add(name);
    }
  }

  return Array.from(components);
}

/**
 * Extract navigation links from source code with element labels
 */
function extractLinks(code: string): { links: string[]; linkDetails: LinkInfo[] } {
  const seen = new Set<string>();
  const linkDetails: LinkInfo[] = [];

  // Match <Link href="/path" ...>label</Link> or <a href="/path" ...>label</a>
  const linkTagRegex = /<(?:Link|a)\s+[^>]*href\s*=\s*["'`]([^"'`]+)["'`][^>]*>([\s\S]*?)<\/(?:Link|a)>/g;
  let match;
  while ((match = linkTagRegex.exec(code)) !== null) {
    const href = match[1];
    if (href.startsWith("/") && !href.startsWith("//")) {
      // Extract text content, stripping nested JSX tags
      const rawLabel = match[2].replace(/<[^>]+>/g, "").trim();
      const label = rawLabel || href;
      if (!seen.has(href + "::" + label)) {
        seen.add(href + "::" + label);
        linkDetails.push({ href, label });
      }
    }
  }

  // Match standalone href= (not already captured by tag regex)
  const hrefRegex = /href\s*=\s*["'`]([^"'`]+)["'`]/g;
  while ((match = hrefRegex.exec(code)) !== null) {
    const href = match[1];
    if (href.startsWith("/") && !href.startsWith("//")) {
      if (!linkDetails.some((l) => l.href === href)) {
        linkDetails.push({ href, label: href });
      }
    }
  }

  // Match router.push("/path") or router.replace("/path")
  const routerRegex = /router\.(push|replace)\s*\(\s*["'`]([^"'`]+)["'`]/g;
  while ((match = routerRegex.exec(code)) !== null) {
    const route = match[2];
    if (route.startsWith("/") && !linkDetails.some((l) => l.href === route)) {
      linkDetails.push({ href: route, label: `router.${match[1]}("${route}")` });
    }
  }

  // Match redirect("/path")
  const redirectRegex = /redirect\s*\(\s*["'`]([^"'`]+)["'`]/g;
  while ((match = redirectRegex.exec(code)) !== null) {
    const route = match[1];
    if (route.startsWith("/") && !linkDetails.some((l) => l.href === route)) {
      linkDetails.push({ href: route, label: `redirect("${route}")` });
    }
  }

  // Match navigate("/path")
  const navigateRegex = /navigate\s*\(\s*["'`]([^"'`]+)["'`]/g;
  while ((match = navigateRegex.exec(code)) !== null) {
    const route = match[1];
    if (route.startsWith("/") && !linkDetails.some((l) => l.href === route)) {
      linkDetails.push({ href: route, label: `navigate("${route}")` });
    }
  }

  const links = Array.from(new Set(linkDetails.map((l) => l.href)));

  return { links, linkDetails };
}

/**
 * Parse a project from a map of file paths to file contents
 */
export function parseProject(
  projectName: string,
  files: Map<string, string>
): ProjectData {
  const filePaths = Array.from(files.keys());
  const framework = detectFramework(filePaths);

  const pages: PageNode[] = [];

  for (const [filePath, code] of Array.from(files.entries())) {
    if (!isPageFile(filePath, framework)) continue;

    const route = extractRoute(filePath, framework);
    const components = extractComponents(code);
    const { links, linkDetails } = extractLinks(code);

    pages.push({
      id: route,
      route,
      filePath,
      components,
      links,
      linkDetails,
      code,
    });
  }

  // Sort pages so "/" comes first
  pages.sort((a, b) => {
    if (a.route === "/") return -1;
    if (b.route === "/") return 1;
    return a.route.localeCompare(b.route);
  });

  const designSystem = extractDesignSystem(files);

  return { name: projectName, framework, pages, designSystem };
}
