import { NextResponse } from "next/server";
import { generateDiligenceBriefPdf } from "@/lib/diligence-pdf";

export const dynamic = "force-dynamic";

export async function GET() {
  const bytes = await generateDiligenceBriefPdf();
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="mellenth-diligence-brief.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
