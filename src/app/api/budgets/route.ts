import { NextRequest, NextResponse } from "next/server";
import { updateTargetsSchema } from "@/lib/schema";
import { getTargets, setTarget } from "@/lib/server-db";

export async function GET() {
  return NextResponse.json({ targets: getTargets() });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateTargetsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid target payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const targets = setTarget(
      parsed.data.kind,
      parsed.data.category,
      parsed.data.amount
    );
    return NextResponse.json({ targets });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
