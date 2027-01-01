import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOrgSession } from "@/lib/auth";
import { generateFindingTriage } from "@/lib/neon-ai";

const bodySchema = z.object({
  title: z.string().min(2).max(160),
  severity: z.string().min(2).max(20),
  summary: z.string().min(2).max(1000),
  hostname: z.string().min(2).max(160),
});

export async function POST(req: Request) {
  const session = await requireOrgSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const raw = await req.json();
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid finding payload." }, { status: 400 });
  }

  const out = await generateFindingTriage(parsed.data);
  return NextResponse.json(out);
}
