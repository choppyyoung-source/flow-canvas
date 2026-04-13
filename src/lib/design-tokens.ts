import type { DesignSystem, DesignToken } from "./types";

/**
 * Extract design tokens from project files
 */
export function extractDesignSystem(files: Map<string, string>): DesignSystem {
  const colors: DesignToken[] = [];
  const typography: DesignToken[] = [];
  const spacing: DesignToken[] = [];
  const radius: DesignToken[] = [];
  let componentLibrary: string | null = null;
  let rawTailwindConfig: string | null = null;
  let rawCssVars: string | null = null;

  // Find tailwind config
  for (const [path, content] of Array.from(files.entries())) {
    if (
      path.match(/tailwind\.config\.(ts|js|mjs|cjs)$/) &&
      !path.includes("node_modules")
    ) {
      rawTailwindConfig = content;
      extractFromTailwindConfig(content, colors, spacing, radius, typography);
    }
  }

  // Find CSS files with variables
  for (const [path, content] of Array.from(files.entries())) {
    if (
      (path.endsWith(".css") || path.endsWith(".scss")) &&
      !path.includes("node_modules") &&
      content.includes("--")
    ) {
      rawCssVars = content;
      extractFromCssVars(content, colors, spacing, radius, typography);
    }
  }

  // Detect component library from package.json or imports
  for (const [path, content] of Array.from(files.entries())) {
    if (path.endsWith("package.json") && !path.includes("node_modules")) {
      componentLibrary = detectComponentLibrary(content);
    }
  }

  return {
    colors: deduplicateTokens(colors),
    typography: deduplicateTokens(typography),
    spacing: deduplicateTokens(spacing),
    radius: deduplicateTokens(radius),
    componentLibrary,
    rawTailwindConfig,
    rawCssVars,
  };
}

function deduplicateTokens(tokens: DesignToken[]): DesignToken[] {
  const seen = new Set<string>();
  return tokens.filter((t) => {
    const key = `${t.name}:${t.value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function extractFromTailwindConfig(
  content: string,
  colors: DesignToken[],
  spacing: DesignToken[],
  radius: DesignToken[],
  typography: DesignToken[]
) {
  // Extract color definitions: color-name: "value" or color-name: { DEFAULT: "value", ... }
  const colorBlockRegex =
    /colors\s*:\s*\{([\s\S]*?)\n\s{4,6}\}/;
  const colorMatch = colorBlockRegex.exec(content);
  if (colorMatch) {
    const block = colorMatch[1];
    // Match simple key-value: name: "value"
    const kvRegex = /(\w[\w-]*):\s*["']([^"']+)["']/g;
    let m;
    while ((m = kvRegex.exec(block)) !== null) {
      const name = m[1];
      const value = m[2];
      if (looksLikeColor(value)) {
        colors.push({
          name,
          value,
          category: "color",
          source: "tailwind.config",
        });
      }
    }
  }

  // Extract fontFamily
  const fontRegex = /fontFamily\s*:\s*\{[\s\S]*?(\w+)\s*:\s*\[([^\]]+)\]/g;
  let fm;
  while ((fm = fontRegex.exec(content)) !== null) {
    typography.push({
      name: `font-${fm[1]}`,
      value: fm[2].replace(/["']/g, "").trim(),
      category: "typography",
      source: "tailwind.config",
    });
  }

  // Extract borderRadius
  const radiusRegex =
    /borderRadius\s*:\s*\{([\s\S]*?)\}/;
  const radiusMatch = radiusRegex.exec(content);
  if (radiusMatch) {
    const block = radiusMatch[1];
    const kvRegex = /(\w+)\s*:\s*["']([^"']+)["']/g;
    let rm;
    while ((rm = kvRegex.exec(block)) !== null) {
      radius.push({
        name: rm[1],
        value: rm[2],
        category: "radius",
        source: "tailwind.config",
      });
    }
  }
}

function extractFromCssVars(
  content: string,
  colors: DesignToken[],
  spacing: DesignToken[],
  radius: DesignToken[],
  typography: DesignToken[]
) {
  // Match CSS custom properties: --name: value;
  const varRegex = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = varRegex.exec(content)) !== null) {
    const name = m[1];
    const value = m[2].trim();

    // Categorize
    if (isColorVar(name, value)) {
      colors.push({ name: `--${name}`, value, category: "color", source: "CSS" });
    } else if (isRadiusVar(name)) {
      radius.push({ name: `--${name}`, value, category: "radius", source: "CSS" });
    } else if (isTypographyVar(name)) {
      typography.push({
        name: `--${name}`,
        value,
        category: "typography",
        source: "CSS",
      });
    } else if (isSpacingVar(name)) {
      spacing.push({
        name: `--${name}`,
        value,
        category: "spacing",
        source: "CSS",
      });
    }
  }
}

function looksLikeColor(value: string): boolean {
  return (
    value.startsWith("#") ||
    value.startsWith("rgb") ||
    value.startsWith("hsl") ||
    value.startsWith("oklch") ||
    /^\d+\s+\d+%?\s+\d+%?/.test(value) // HSL shorthand like "0 0% 100%"
  );
}

function isColorVar(name: string, value: string): boolean {
  const colorNames = [
    "background",
    "foreground",
    "card",
    "popover",
    "primary",
    "secondary",
    "muted",
    "accent",
    "destructive",
    "border",
    "input",
    "ring",
    "chart",
    "sidebar",
    "color",
  ];
  return colorNames.some((c) => name.includes(c)) || looksLikeColor(value);
}

function isRadiusVar(name: string): boolean {
  return name.includes("radius") || name.includes("rounded");
}

function isTypographyVar(name: string): boolean {
  return (
    name.includes("font") ||
    name.includes("text") ||
    name.includes("heading") ||
    name.includes("line-height") ||
    name.includes("letter-spacing")
  );
}

function isSpacingVar(name: string): boolean {
  return (
    name.includes("spacing") ||
    name.includes("gap") ||
    name.includes("padding") ||
    name.includes("margin")
  );
}

function detectComponentLibrary(packageJson: string): string | null {
  try {
    const pkg = JSON.parse(packageJson);
    const allDeps = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {}),
    };

    if (allDeps["@shadcn/ui"] || allDeps["shadcn-ui"]) return "shadcn/ui";
    if (allDeps["@radix-ui/react-dialog"]) return "Radix UI";
    if (allDeps["@headlessui/react"]) return "Headless UI";
    if (allDeps["@chakra-ui/react"]) return "Chakra UI";
    if (allDeps["@mui/material"]) return "Material UI";
    if (allDeps["antd"]) return "Ant Design";
    if (allDeps["@mantine/core"]) return "Mantine";

    return null;
  } catch {
    return null;
  }
}
