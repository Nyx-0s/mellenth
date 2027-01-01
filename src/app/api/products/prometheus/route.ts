import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PROMETHEUS_SCENARIOS,
  analyzeSignalStream,
  type SignalEvent,
} from "@/lib/engines/prometheus";

const eventSchema = z.object({
  timestamp: z.string(),
  actor: z.string().min(1).max(80),
  action: z.string().min(1).max(16),
  endpoint: z.string().min(1).max(160),
  resource: z.string().max(100).optional(),
  status: z.number().int().min(100).max(599).optional(),
  bytes: z.number().min(0).max(1_000_000_000).optional(),
  ip: z.string().max(64).optional(),
  severityHint: z.enum(["low", "medium", "high", "critical"]).optional(),
});

const bodySchema = z.object({
  scenarioId: z.string().optional(),
  events: z.array(eventSchema).min(1).max(500).optional(),
});

export async function GET() {
  return NextResponse.json({
    scenarios: Object.entries(PROMETHEUS_SCENARIOS).map(([id, s]) => ({
      id,
      name: s.name,
      description: s.description,
      eventCount: s.events.length,
      events: s.events,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid signal stream JSON." },
        { status: 400 }
      );
    }

    let events: SignalEvent[] | undefined = parsed.data.events;
    if (!events && parsed.data.scenarioId) {
      events = PROMETHEUS_SCENARIOS[parsed.data.scenarioId]?.events;
    }
    if (!events || events.length === 0) {
      return NextResponse.json(
        { error: "Provide either a valid scenarioId or an events array." },
        { status: 400 }
      );
    }

    const analysis = analyzeSignalStream(events);
    return NextResponse.json({ analysis });
  } catch {
    return NextResponse.json(
      { error: "Failed to parse Prometheus signal stream." },
      { status: 400 }
    );
  }
}
