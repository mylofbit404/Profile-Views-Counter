import { NextRequest, NextResponse } from "next/server";
import { isValidUsername, normalizeUsername } from "@/lib/badge/format";
import { getCounterStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_USERS = 50;

type Body = {
  username?: unknown;
  usernames?: unknown;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Expected a JSON body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const submitted = [
    ...(Array.isArray(body.usernames) ? body.usernames : []),
    ...(typeof body.username === "string" ? [body.username] : []),
  ]
    .filter((value): value is string => typeof value === "string")
    .map(normalizeUsername)
    .filter(Boolean);

  const usernames = [...new Set(submitted)];

  if (usernames.length === 0) {
    return NextResponse.json(
      { ok: false, error: "At least one username is required." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (usernames.length > MAX_USERS) {
    return NextResponse.json(
      { ok: false, error: `A maximum of ${MAX_USERS} usernames can be incremented at once.` },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const invalid = usernames.filter((username) => !isValidUsername(username));
  if (invalid.length > 0) {
    return NextResponse.json(
      { ok: false, error: "One or more usernames are not valid.", invalid },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const store = getCounterStore();
    const counts = await Promise.all(
      usernames.map(async (username) => ({
        username,
        count: await store.increment(username),
      })),
    );

    return NextResponse.json(
      { ok: true, status: store.status(), users: counts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ghpvc] Increment request failed.", error);
    return NextResponse.json(
      { ok: false, error: "The counter could not be updated." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
