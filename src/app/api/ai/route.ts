import { NextRequest, NextResponse } from "next/server";

interface PageInput {
  route: string;
  filePath: string;
  code: string;
}

interface AnnotationInput {
  pageId: string;
  type: string;
  priority: string;
  comment: string;
}

export async function POST(req: NextRequest) {
  try {
    const { apiKey, spec, pages, annotations } = (await req.json()) as {
      apiKey: string;
      spec: string;
      pages: PageInput[];
      annotations: AnnotationInput[];
    };

    if (!apiKey || !spec) {
      return NextResponse.json(
        { error: "API key and spec are required" },
        { status: 400 }
      );
    }

    const results = [];

    for (const page of pages) {
      const pageAnnotations = annotations.filter(
        (a) => a.pageId === page.route || a.pageId === page.filePath
      );

      if (pageAnnotations.length === 0) continue;

      const prompt = `You are an expert React/Next.js developer. Here is the current source code for the page at route "${page.route}" (file: ${page.filePath}):

\`\`\`tsx
${page.code}
\`\`\`

Here are the annotations/change requests for this page, ordered by priority:

${pageAnnotations
  .map(
    (a, i) =>
      `${i + 1}. [${a.priority}] [${a.type}] ${a.comment}`
  )
  .join("\n")}

Full project spec for context:
${spec.slice(0, 4000)}

Please implement ALL the requested changes. Output ONLY the complete modified source code with no explanation. Keep all existing functionality intact unless explicitly asked to change it.`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 4096,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(
          err.error?.message || `Anthropic API error: ${response.status}`
        );
      }

      const data = await response.json();
      const content =
        data.content?.[0]?.type === "text" ? data.content[0].text : "";

      // Extract code from markdown code block if present
      const codeMatch = content.match(/```(?:tsx?|jsx?)?\n([\s\S]*?)```/);
      const modifiedCode = codeMatch ? codeMatch[1].trim() : content.trim();

      results.push({
        pageRoute: page.route,
        filePath: page.filePath,
        original: page.code,
        modified: modifiedCode,
        summary: `Applied ${pageAnnotations.length} annotation(s): ${pageAnnotations.map((a) => `[${a.priority}] ${a.type}`).join(", ")}`,
      });
    }

    return NextResponse.json({ results });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to generate code";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
