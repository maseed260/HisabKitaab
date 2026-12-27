import { NextRequest, NextResponse } from "next/server";
import { setMonthlyIncomeSchema } from "@/lib/schema";
import { setMonthIncome } from "@/lib/server-db";

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = setMonthlyIncomeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid income payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const entries = setMonthIncome(
      parsed.data.month,
      parsed.data.salary,
      parsed.data.other
    );
    return NextResponse.json({ entries });
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
