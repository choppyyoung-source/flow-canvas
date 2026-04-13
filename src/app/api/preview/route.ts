import { NextRequest, NextResponse } from "next/server";
import { generatePreviewHTML } from "@/lib/preview-renderer";

export const runtime = "nodejs";

/**
 * POST /api/preview
 * Takes page code and CSS vars, returns rendered HTML for iframe preview
 */
export async function POST(request: NextRequest) {
  try {
    const { code, cssVars, pageId } = await request.json();

    if (!code) {
      return NextResponse.json({ error: "No code provided" }, { status: 400 });
    }

    const html = generatePreviewHTML(code, cssVars, pageId);

    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
