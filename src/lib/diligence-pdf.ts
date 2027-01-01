import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export async function generateDiligenceBriefPdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const w = 595.28;
  const h = 841.89;
  const m = 44;
  const page = pdf.addPage([w, h]);

  page.drawRectangle({ x: 0, y: h - 108, width: w, height: 108, color: rgb(0.04, 0.02, 0.03) });
  page.drawRectangle({ x: 0, y: h - 111, width: w, height: 3, color: rgb(0.88, 0.11, 0.18) });

  page.drawText("MELLENTH SYSTEMS  |  DILIGENCE BRIEF", {
    x: m,
    y: h - 38,
    size: 9,
    font: bold,
    color: rgb(1, 0.42, 0.29),
  });
  page.drawText("Five-Product Governed AI & Security Platform", {
    x: m,
    y: h - 66,
    size: 18,
    font: bold,
    color: rgb(0.97, 0.96, 0.95),
  });
  page.drawText(`Live URL: https://mellenth.tech   |   Generated: ${new Date().toISOString().slice(0, 10)}`, {
    x: m,
    y: h - 88,
    size: 9,
    font,
    color: rgb(0.7, 0.65, 0.67),
  });

  let y = h - 140;

  page.drawText("1. Live Product Suite", { x: m, y, size: 12, font: bold, color: rgb(0.1, 0.1, 0.12) });
  y -= 18;
  const products = [
    ["Prometheus (/prometheus)", "Causal graph early-warning engine: Shannon entropy, burst z-scores, multi-hop risk propagation & counterfactual gate simulation."],
    ["Zero-Trust Sentinel (/sentinel)", "Authorization-first EASM SaaS: DNS TXT / HTTPS ownership gate, SSRF blocklist, Python FastAPI + passive TS scanner, A4 PDF reports."],
    ["ConsentArkhe (/consentarkhe)", "Policy gate & SHA-256 hash-chained audit ledger separating safe READs from gated writes/deletes with tamper detection."],
    ["AQW (/aqw)", "Direct-HTTP contract, JSON schema, security-header & latency-budget QA runner (SSRF protected)."],
    ["ADSC (/adsc)", "Quarantine-first CSV/ERP migration engine with normalization, duplicate/schema isolation & SHA-256 read-back reconciliation."],
  ];
  for (const [name, desc] of products) {
    page.drawText(`- ${name}`, { x: m + 4, y, size: 9.5, font: bold, color: rgb(0.12, 0.12, 0.14) });
    y -= 13;
    page.drawText(desc, { x: m + 14, y, size: 8.2, font, color: rgb(0.32, 0.3, 0.32), maxWidth: w - m * 2 - 16 });
    y -= 24;
  }

  y -= 8;
  page.drawText("2. Commercial Pricing & Payment Rails", { x: m, y, size: 12, font: bold, color: rgb(0.1, 0.1, 0.12) });
  y -= 18;
  const pricing = [
    "India Sentinel Wedge: 72-Hr Snapshot INR 9,999 | Remediation INR 29,999-75,000+ | Monitoring INR 15,000-40,000/mo",
    "Global Platform Tiers: Founding Pilot $490/mo | Growth Workforce $1,900/mo | Enterprise Sovereign Custom",
    "Supported Payment Rails (/pay): UPI (India), Bank Transfer (NEFT/IMPS/RTGS/SWIFT), and PayPal.me username links",
    "Verification Model: Manual proforma invoicing with UTR / PayPal transaction ID submission & SMTP founder alerts",
  ];
  for (const line of pricing) {
    page.drawText(`- ${line}`, { x: m + 4, y, size: 8.6, font, color: rgb(0.25, 0.25, 0.28) });
    y -= 15;
  }

  y -= 16;
  page.drawText("3. Honest Funding-Readiness Status", { x: m, y, size: 12, font: bold, color: rgb(0.1, 0.1, 0.12) });
  y -= 18;
  page.drawText("Verified Live Today:", { x: m + 4, y, size: 9.5, font: bold, color: rgb(0.06, 0.52, 0.34) });
  y -= 14;
  for (const line of [
    "All 5 working interactive product engines deployed live at https://mellenth.tech",
    "SSRF IP blocklist, DNS/HTTPS verification gate, SHA-256 tamper verification, and unit test suite passing",
    "Proforma invoice PDF generator + UPI/Bank/PayPal manual payment verification flow + SMTP alerts",
  ]) {
    page.drawText(`  * ${line}`, { x: m + 6, y, size: 8.4, font, color: rgb(0.25, 0.25, 0.28) });
    y -= 13;
  }

  y -= 10;
  page.drawText("External Milestones Still Required:", { x: m + 4, y, size: 9.5, font: bold, color: rgb(0.76, 0.44, 0.04) });
  y -= 14;
  for (const line of [
    "Managed production PostgreSQL (Neon/Supabase) + AUTH_SECRET env vars in Vercel for multi-tenant /app accounts",
    "Dedicated Python FastAPI worker hosting (Render/Fly/Oracle) linked via SCANNER_ENGINE_URL",
    "Paying pilot customer metrics (MRR, retention, verified case studies) and independent third-party pentest",
  ]) {
    page.drawText(`  * ${line}`, { x: m + 6, y, size: 8.4, font, color: rgb(0.25, 0.25, 0.28) });
    y -= 13;
  }

  page.drawText(
    "Mellenth Systems  |  Zero fabricated traction or placeholder metrics  |  https://mellenth.tech/investor",
    { x: m, y: 28, size: 7.8, font, color: rgb(0.5, 0.5, 0.52) }
  );

  return pdf.save();
}
