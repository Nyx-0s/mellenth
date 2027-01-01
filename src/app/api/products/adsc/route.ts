import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADSC_SAMPLES,
  runAdscPipeline,
  type SchemaTemplateId,
} from "@/lib/engines/adsc";

const bodySchema = z.object({
  templateId: z.enum(["staff_directory", "customer_ledger"]).default("staff_directory"),
  csv: z.string().min(10).max(200_000),
});

export async function GET() {
  return NextResponse.json({
    samples: Object.entries(ADSC_SAMPLES).map(([id, s]) => ({
      id,
      name: s.name,
      description: s.description,
      csv: s.csv,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid CSV migration payload." },
        { status: 400 }
      );
    }

    const report = runAdscPipeline(
      parsed.data.csv,
      parsed.data.templateId as SchemaTemplateId
    );
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ADSC pipeline failed." },
      { status: 400 }
    );
  }
}
