import { NextRequest, NextResponse } from "next/server";
import { createEntrySchema } from "@/lib/schema";
import { addEntry, listEntries } from "@/lib/server-db";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const entries = listEntries({
    month: searchParams.get("month"),
    type: searchParams.get("type"),
    category: searchParams.get("category"),
    q: searchParams.get("q"),
  });
  return NextResponse.json({ entries });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid entry payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const created = addEntry(parsed.data);
    return NextResponse.json({ entry: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
