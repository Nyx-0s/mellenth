import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

interface ReportFinding {
  severity: string;
  category: string;
  title: string;
  summary: string;
  impact: string;
  remediation: string;
  cvssScore: number | null;
  status: string;
}

interface ReportData {
  organizationName: string;
  domain: string;
  authorizedAt: Date | null;
  verifiedAt: Date | null;
  scanId: string;
  scanDate: Date;
  engineUsed: string;
  riskScore: number;
  assetCount: number;
  counts: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  findings: ReportFinding[];
  assets: Array<{ hostname: string; assetType: string; httpStatus: number | null; isLive: boolean }>;
}

const SEV_COLOR: Record<string, [number, number, number]> = {
  critical: [0.86, 0.15, 0.15],
  high: [0.92, 0.35, 0.05],
  medium: [0.85, 0.55, 0.04],
  low: [0.06, 0.55, 0.8],
  info: [0.42, 0.48, 0.58],
};

function sanitizePdfText(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateSecurityReportPdf(data: ReportData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 44;

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 32) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  // Top dark executive banner
  page.drawRectangle({
    x: 0,
    y: pageHeight - 118,
    width: pageWidth,
    height: 118,
    color: rgb(0.05, 0.08, 0.14),
  });
  page.drawRectangle({
    x: 0,
    y: pageHeight - 121,
    width: pageWidth,
    height: 3,
    color: rgb(0.05, 0.65, 0.91),
  });

  page.drawText("MELLENTH  |  ZERO-TRUST SENTINEL", {
    x: margin,
    y: pageHeight - 40,
    size: 9,
    font: bold,
    color: rgb(0.22, 0.74, 0.97),
  });
  page.drawText("External Attack Surface Assessment", {
    x: margin,
    y: pageHeight - 68,
    size: 20,
    font: bold,
    color: rgb(0.97, 0.98, 0.99),
  });
  page.drawText(
    sanitizePdfText(`Target: ${data.domain}   |   Organization: ${data.organizationName}`),
    {
      x: margin,
      y: pageHeight - 92,
      size: 10,
      font,
      color: rgb(0.7, 0.76, 0.85),
    }
  );
  page.drawText(
    sanitizePdfText(`Scan Date: ${data.scanDate.toISOString().slice(0, 16).replace("T", " ")} UTC   |   Engine: ${data.engineUsed}`),
    {
      x: margin,
      y: pageHeight - 107,
      size: 8.5,
      font,
      color: rgb(0.55, 0.62, 0.73),
    }
  );

  y = pageHeight - 148;

  // Authorization boundary box
  page.drawRectangle({
    x: margin,
    y: y - 44,
    width: pageWidth - margin * 2,
    height: 44,
    color: rgb(0.94, 0.97, 0.99),
    borderColor: rgb(0.78, 0.86, 0.94),
    borderWidth: 1,
  });
  page.drawText("AUTHORIZED SCOPE ATTESTATION", {
    x: margin + 12,
    y: y - 16,
    size: 8,
    font: bold,
    color: rgb(0.06, 0.36, 0.56),
  });
  page.drawText(
    sanitizePdfText(
      `Ownership verified: ${data.verifiedAt ? data.verifiedAt.toISOString().slice(0, 10) : "Recorded"}  |  Authorization logged: ${data.authorizedAt ? data.authorizedAt.toISOString().slice(0, 10) : "Recorded"}  |  Scan ID: ${data.scanId.slice(0, 16)}`
    ),
    {
      x: margin + 12,
      y: y - 32,
      size: 8.5,
      font,
      color: rgb(0.22, 0.28, 0.37),
    }
  );
  y -= 66;

  // Executive KPI cards
  const cardW = (pageWidth - margin * 2 - 24) / 3;
  const scoreColor =
    data.riskScore >= 85
      ? rgb(0.06, 0.58, 0.38)
      : data.riskScore >= 70
      ? rgb(0.06, 0.5, 0.76)
      : data.riskScore >= 50
      ? rgb(0.78, 0.48, 0.04)
      : rgb(0.8, 0.16, 0.16);

  const kpis = [
    { label: "POSTURE SCORE", value: `${data.riskScore} / 100`, color: scoreColor },
    { label: "DISCOVERED ASSETS", value: String(data.assetCount), color: rgb(0.1, 0.14, 0.22) },
    { label: "TOTAL FINDINGS", value: String(data.findings.length), color: rgb(0.1, 0.14, 0.22) },
  ];

  kpis.forEach((k, i) => {
    const cx = margin + i * (cardW + 12);
    page.drawRectangle({
      x: cx,
      y: y - 58,
      width: cardW,
      height: 58,
      color: rgb(0.98, 0.99, 1),
      borderColor: rgb(0.86, 0.89, 0.93),
      borderWidth: 1,
    });
    page.drawText(k.label, {
      x: cx + 12,
      y: y - 18,
      size: 7.5,
      font: bold,
      color: rgb(0.4, 0.46, 0.55),
    });
    page.drawText(k.value, {
      x: cx + 12,
      y: y - 44,
      size: 20,
      font: bold,
      color: k.color,
    });
  });
  y -= 82;

  // Severity Distribution Bar Chart
  page.drawText("Severity Distribution", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.08, 0.11, 0.18),
  });
  y -= 20;

  const totalForBar = Math.max(1, data.findings.length);
  const sevEntries: Array<[string, number]> = [
    ["critical", data.counts.critical],
    ["high", data.counts.high],
    ["medium", data.counts.medium],
    ["low", data.counts.low],
    ["info", data.counts.info],
  ];

  for (const [sev, count] of sevEntries) {
    const [r, g, b] = SEV_COLOR[sev] ?? [0.4, 0.4, 0.4];
    page.drawText(sev.toUpperCase(), {
      x: margin,
      y: y - 2,
      size: 8,
      font: bold,
      color: rgb(r, g, b),
    });
    const barX = margin + 72;
    const maxBarW = pageWidth - margin * 2 - 110;
    page.drawRectangle({
      x: barX,
      y: y - 4,
      width: maxBarW,
      height: 10,
      color: rgb(0.93, 0.95, 0.97),
    });
    if (count > 0) {
      page.drawRectangle({
        x: barX,
        y: y - 4,
        width: Math.max(8, (count / totalForBar) * maxBarW),
        height: 10,
        color: rgb(r, g, b),
      });
    }
    page.drawText(String(count), {
      x: barX + maxBarW + 10,
      y: y - 2,
      size: 8.5,
      font: bold,
      color: rgb(0.2, 0.25, 0.33),
    });
    y -= 18;
  }

  y -= 16;

  // Asset Inventory Snapshot
  page.drawText("Asset Inventory Snapshot", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.08, 0.11, 0.18),
  });
  y -= 16;
  for (const asset of data.assets.slice(0, 12)) {
    ensureSpace(16);
    page.drawText(
      sanitizePdfText(
        `- ${asset.hostname}  (${asset.assetType.replace("_", " ")})  |  ${asset.isLive ? "Live" : "Observed"}${asset.httpStatus ? ` | HTTP ${asset.httpStatus}` : ""}`
      ),
      {
        x: margin + 6,
        y,
        size: 8.5,
        font,
        color: rgb(0.24, 0.3, 0.38),
      }
    );
    y -= 13;
  }

  y -= 18;

  // Detailed Findings
  ensureSpace(40);
  page.drawText("Security Findings & Remediation Guidance", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.08, 0.11, 0.18),
  });
  y -= 18;

  if (data.findings.length === 0) {
    page.drawText("No security issues were flagged during this assessment.", {
      x: margin,
      y,
      size: 9.5,
      font,
      color: rgb(0.25, 0.45, 0.35),
    });
    y -= 18;
  } else {
    const order: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const sorted = [...data.findings].sort(
      (a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9)
    );

    for (const f of sorted) {
      const summaryLines = wrapText(`Summary: ${f.summary}`, 95);
      const impactLines = wrapText(`Impact: ${f.impact}`, 95);
      const remLines = wrapText(`Remediation: ${f.remediation}`, 95);
      const blockHeight = 30 + (summaryLines.length + impactLines.length + remLines.length) * 11 + 12;
      ensureSpace(blockHeight);

      const [r, g, b] = SEV_COLOR[f.severity] ?? [0.4, 0.4, 0.4];
      page.drawRectangle({
        x: margin,
        y: y - blockHeight + 10,
        width: pageWidth - margin * 2,
        height: blockHeight - 6,
        color: rgb(0.985, 0.99, 0.995),
        borderColor: rgb(0.87, 0.9, 0.94),
        borderWidth: 0.75,
      });
      page.drawRectangle({
        x: margin,
        y: y - blockHeight + 10,
        width: 4,
        height: blockHeight - 6,
        color: rgb(r, g, b),
      });

      page.drawText(
        sanitizePdfText(
          `[${f.severity.toUpperCase()}]  ${f.title}${f.cvssScore ? `  (CVSS ${f.cvssScore.toFixed(1)})` : ""}`
        ),
        {
          x: margin + 12,
          y: y - 10,
          size: 9.5,
          font: bold,
          color: rgb(0.08, 0.12, 0.2),
        }
      );

      let cursorY = y - 24;
      for (const line of [...summaryLines, ...impactLines, ...remLines]) {
        page.drawText(line, {
          x: margin + 12,
          y: cursorY,
          size: 8.2,
          font,
          color: rgb(0.28, 0.34, 0.43),
        });
        cursorY -= 11;
      }
      y -= blockHeight + 6;
    }
  }

  // Footer across all pages
  const pages = pdf.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `Mellenth Zero-Trust Sentinel  |  Confidential Security Report  |  Page ${idx + 1} of ${pages.length}`,
      {
        x: margin,
        y: 22,
        size: 7.5,
        font,
        color: rgb(0.5, 0.56, 0.65),
      }
    );
  });

  return pdf.save();
}
