import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * GET /api/project/proxy?path=/some-route&port=4123
 *
 * Proxies requests to the dev server running on localhost:{port}.
 * This keeps the iframe same-origin so contentDocument access works
 * for element inspection, style editing, hover highlighting, etc.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const targetPath = searchParams.get("path") || "/";
  const port = searchParams.get("port");

  if (!port) {
    return new NextResponse("Missing port parameter", { status: 400 });
  }

  try {
    const targetUrl = `http://localhost:${port}${targetPath}`;
    const res = await fetch(targetUrl, {
      headers: {
        Accept: request.headers.get("Accept") || "*/*",
        "Accept-Encoding": "identity", // don't compress, we'll stream as-is
      },
      signal: AbortSignal.timeout(10000),
    });

    const contentType = res.headers.get("content-type") || "text/html";
    const body = await res.arrayBuffer();

    // For HTML responses, inject a <base> tag so relative resource URLs
    // go through our proxy too. Also rewrite asset URLs.
    if (contentType.includes("text/html")) {
      let html = new TextDecoder().decode(body);

      // Rewrite script/link/img src to go through proxy
      html = rewriteAssetUrls(html, port);

      return new NextResponse(html, {
        status: res.status,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(body, {
      status: res.status,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": contentType.includes("javascript") || contentType.includes("css")
          ? "no-store"
          : "public, max-age=3600",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Proxy error";
    return new NextResponse(message, { status: 502 });
  }
}

/**
 * Rewrite asset URLs in HTML so they go through our proxy.
 * Converts href="/xxx" and src="/xxx" to go through /api/project/proxy?path=/xxx&port=PORT
 */
function rewriteAssetUrls(html: string, port: string): string {
  const proxyBase = `/api/project/proxy?port=${port}&path=`;

  // Rewrite src="/_next/..." and href="/_next/..." etc.
  // Match src="/" or href="/" patterns (absolute paths starting with /)
  html = html.replace(
    /(src|href|action)=(["'])(\/[^"']*)\2/gi,
    (match, attr, quote, path) => {
      // Don't rewrite data: URLs, blob: URLs, or already-proxied URLs
      if (path.startsWith("/api/project/proxy")) return match;
      return `${attr}=${quote}${proxyBase}${encodeURIComponent(path)}${quote}`;
    }
  );

  // Also handle srcset attributes
  html = html.replace(
    /srcset=(["'])([^"']+)\1/gi,
    (match, quote, srcset) => {
      const rewritten = srcset
        .split(",")
        .map((entry: string) => {
          const parts = entry.trim().split(/\s+/);
          if (parts[0] && parts[0].startsWith("/") && !parts[0].startsWith("/api/project/proxy")) {
            parts[0] = `${proxyBase}${encodeURIComponent(parts[0])}`;
          }
          return parts.join(" ");
        })
        .join(", ");
      return `srcset=${quote}${rewritten}${quote}`;
    }
  );

  // Inject a script that intercepts dynamic fetch/XHR to proxy them too
  const proxyScript = `
<script>
(function() {
  const PROXY_BASE = "/api/project/proxy?port=${port}&path=";

  // Intercept fetch
  const origFetch = window.fetch;
  window.fetch = function(input, init) {
    if (typeof input === "string" && input.startsWith("/") && !input.startsWith("/api/project/proxy")) {
      input = PROXY_BASE + encodeURIComponent(input);
    } else if (input instanceof Request && input.url) {
      try {
        const u = new URL(input.url);
        if (u.origin === location.origin && u.pathname.startsWith("/") && !u.pathname.startsWith("/api/project/proxy")) {
          input = new Request(PROXY_BASE + encodeURIComponent(u.pathname + u.search), input);
        }
      } catch {}
    }
    return origFetch.call(this, input, init);
  };

  // Intercept XMLHttpRequest
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    if (typeof url === "string" && url.startsWith("/") && !url.startsWith("/api/project/proxy")) {
      url = PROXY_BASE + encodeURIComponent(url);
    }
    return origOpen.apply(this, [method, url, ...Array.prototype.slice.call(arguments, 2)]);
  };

  // Intercept Next.js router navigation
  window.addEventListener("popstate", function() {
    // Let Next.js handle it — the proxy will serve the new page
  });
})();
</script>
`;

  // Inject just before </head> or at the start of <head>
  if (html.includes("</head>")) {
    html = html.replace("</head>", proxyScript + "</head>");
  } else if (html.includes("<head>")) {
    html = html.replace("<head>", "<head>" + proxyScript);
  } else {
    html = proxyScript + html;
  }

  return html;
}
