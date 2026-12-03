import { NextRequest, NextResponse } from "next/server";
import { isValidUsername, normalizeUsername } from "@/lib/badge/format";
import { getCounterStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_USERS = 50;

function readUsernames(params: URLSearchParams): string[] {
  const fromList = params.get("usernames") ?? "";
  const single = params.get("username") ?? "";
  const values = [...fromList.split(","), single];
  return [...new Set(values.map(normalizeUsername).filter(Boolean))];
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const usernames = readUsernames(request.nextUrl.searchParams);

  if (usernames.length > MAX_USERS) {
    return NextResponse.json(
      { ok: false, error: `A maximum of ${MAX_USERS} usernames can be requested at once.` },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (usernames.length === 0) {
    return NextResponse.json(
      { ok: true, status: { backend: "memory", persistent: false }, users: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const invalid = usernames.filter((username) => !isValidUsername(username));
  const valid = usernames.filter(isValidUsername);

  try {
    const store = getCounterStore();
    const counts = await store.getMany(valid);
    return NextResponse.json(
      {
        ok: true,
        status: store.status(),
        users: valid.map((username) => ({ username, count: counts[username] ?? 0 })),
        invalid,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[ghpvc] Stats request failed.", error);
    return NextResponse.json(
      { ok: false, error: "Counts are temporarily unavailable." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
