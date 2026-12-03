import { NextRequest } from "next/server";
import { normalizeColor } from "@/lib/badge/colors";
import { formatCount, parseBase, usernameError } from "@/lib/badge/format";
import { isBadgeStyle, renderBadge, renderErrorBadge, type BadgeStyle } from "@/lib/badge/render";
import { getCounterStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const GITHUB_CAMO_USER_AGENT = "github-camo";

function svgResponse(svg: string, status = 200): Response {
  return new Response(svg, {
    status,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
    },
  });
}

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const rawUsername = params.get("username") ?? "";

  if (!rawUsername.trim()) {
    return Response.redirect(new URL("/", request.url), 302);
  }

  const styleParam = params.get("style") ?? "flat";
  const style: BadgeStyle = isBadgeStyle(styleParam) ? styleParam : "flat";
  const label = params.get("label") ?? "Profile views";
  const colorParam = params.get("color") ?? "blue";
  const baseParam = params.get("base");
  const abbreviatedParam = params.get("abbreviated");
  const abbreviated =
    abbreviatedParam !== null && abbreviatedParam !== "" && abbreviatedParam !== "0";
  const previewParam = params.get("preview");
  const preview =
    previewParam !== null && previewParam !== "" && previewParam !== "0";

  try {
    const trimmedUsername = rawUsername.trim();
    const validationError = usernameError(trimmedUsername);
    if (validationError) {
      return svgResponse(renderErrorBadge(label, validationError, style));
    }
    const username = trimmedUsername.toLowerCase();

    const color = normalizeColor(colorParam);
    if (!color) {
      return svgResponse(renderErrorBadge(label, `Color not valid ${colorParam}`, style));
    }

    let baseValue = 0;
    if (baseParam !== null) {
      if (baseParam === "") {
        return svgResponse(
          renderErrorBadge(label, "The base count must only contain digits", style),
        );
      }
      const base = parseBase(baseParam);
      if (base.error) {
        return svgResponse(renderErrorBadge(label, base.error, style));
      }
      baseValue = base.value;
    }

    const store = getCounterStore();
    const userAgent = request.headers.get("user-agent") ?? "";
    // Match komarev: only GitHub's image proxy writes a view, so direct opens,
    // crawlers, and dashboard requests cannot inflate the counter.
    const countRequest = !preview && userAgent.startsWith(GITHUB_CAMO_USER_AGENT);
    const storedCount = countRequest ? await store.increment(username) : await store.get(username);
    const count = storedCount + baseValue;

    if (style === "pixel") {
      return svgResponse(renderBadge({ label, message: "", color, style }));
    }

    return svgResponse(
      renderBadge({
        label,
        message: formatCount(count, abbreviated),
        color,
        style,
      }),
    );
  } catch (error) {
    console.error("[ghpvc] Badge rendering failed.", error);
    return svgResponse(
      renderErrorBadge(label, "Counter unavailable", style),
      200,
    );
  }
}
