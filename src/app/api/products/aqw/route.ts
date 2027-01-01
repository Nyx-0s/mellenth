import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildMellenthSelfSuite,
  runAqwSuite,
  type AqwCheckSpec,
} from "@/lib/engines/aqw";

const checkSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(80),
  url: z.string().url().max(300),
  method: z.enum(["GET", "HEAD"]).optional(),
  expectedStatus: z.number().int().min(100).max(599).default(200),
  maxLatencyMs: z.number().int().min(50).max(10000).default(1500),
  mustContain: z.string().max(120).optional(),
  requiredJsonKeys: z.array(z.string().max(40)).max(10).optional(),
  requireSecurityHeader: z.boolean().optional(),
});

const bodySchema = z.object({
  suiteName: z.string().max(80).optional(),
  preset: z.enum(["mellenth_self", "custom"]).default("mellenth_self"),
  checks: z.array(checkSchema).max(12).optional(),
});

export async function POST(req: Request) {
  try {
    const reqUrl = new URL(req.url);
    const origin = reqUrl.origin;
    const raw = await req.json().catch(() => ({}));
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid AQW suite." },
        { status: 400 }
      );
    }

    let specs: AqwCheckSpec[];
    let suiteName = parsed.data.suiteName?.trim() || "Mellenth Live Contract Suite";
    if (parsed.data.preset === "mellenth_self" || !parsed.data.checks?.length) {
      specs = buildMellenthSelfSuite(origin);
    } else {
      specs = parsed.data.checks;
      suiteName = parsed.data.suiteName?.trim() || "Custom Direct-HTTP Suite";
    }

    const report = await runAqwSuite(suiteName, specs, origin);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AQW suite failed." },
      { status: 400 }
    );
  }
}
