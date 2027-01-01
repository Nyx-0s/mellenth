import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getScannerStatus } from "@/lib/scanner/client";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      scanner: getScannerStatus(),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: "degraded", database: "unreachable", scanner: getScannerStatus() },
      { status: 503 }
    );
  }
}
