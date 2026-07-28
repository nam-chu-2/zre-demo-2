import { NextResponse } from "next/server";
import { computeFinances } from "@/lib/finance";

export function GET() {
  return NextResponse.json(computeFinances());
}
