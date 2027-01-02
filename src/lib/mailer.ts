import nodemailer from "nodemailer";

interface MailPayload {
  subject: string;
  text: string;
  replyTo?: string;
}

interface OutboundPayload {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || user;
  const founderTo = process.env.CONTACT_TO?.trim() || from;
  if (!host || !user || !pass || !from || !founderTo) return null;
  return { host, port, user, pass, from, founderTo };
}

function cleanHeader(val: string): string {
  return val.replace(/[\r\n]+/g, " ").trim();
}

export async function sendEmail(payload: OutboundPayload): Promise<{
  sent: boolean;
  reason?: string;
}> {
  const cfg = getSmtpConfig();
  if (!cfg) return { sent: false, reason: "smtp_not_configured" };

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: { user: cfg.user, pass: cfg.pass },
    });

    await transporter.sendMail({
      from: cfg.from,
      to: cleanHeader(payload.to),
      replyTo: payload.replyTo ? cleanHeader(payload.replyTo) : cfg.founderTo,
      subject: cleanHeader(payload.subject),
      text: payload.text,
    });

    return { sent: true };
  } catch (err) {
    console.error("[mailer] send failed:", err);
    return { sent: false, reason: err instanceof Error ? err.message : "send_error" };
  }
}

export async function sendFounderNotification(payload: MailPayload): Promise<{
  sent: boolean;
  reason?: string;
}> {
  const cfg = getSmtpConfig();
  if (!cfg) return { sent: false, reason: "smtp_not_configured" };
  return sendEmail({
    to: cfg.founderTo,
    subject: payload.subject,
    text: payload.text,
    replyTo: payload.replyTo,
  });
}

export async function sendLeadAutoReply(opts: {
  to: string;
  name?: string;
  plan?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const first = opts.name?.trim().split(/\s+/)[0] || "there";
  const planLine = opts.plan?.trim()
    ? `We noted your interest in: ${cleanHeader(opts.plan)}.`
    : "We have received your message and routed it straight to our founder.";

  const text = [
    `Hi ${first},`,
    ``,
    `Thanks for reaching out to Mellenth. ${planLine}`,
    ``,
    `While we follow up personally, you can test everything live right now (no signup needed):`,
    `• Watch all 5 Governed AI Employees live: https://mellenth.tech/employees`,
    `• Try breaking our 3 live security gates (/dare): https://mellenth.tech/dare`,
    `• Download the 14-slide Company Profile PDF: https://mellenth.tech/investor/Mellenth_Company_Profile_2027.pdf`,
    `• Investor Data Room: https://mellenth.tech/investor`,
    ``,
    `Ready to start immediately?`,
    `• India — 72-Hour External Exposure Snapshot: ₹9,999`,
    `• Global — Founding AI Employee Pilot: $490/mo`,
    `• Checkout & Proforma Invoice PDF: https://mellenth.tech/pay`,
    ``,
    `Just reply to this email with your domain or preferred time for a 10-minute live walkthrough.`,
    ``,
    `— Aryan Ahlawat`,
    `Founder, Mellenth Systems`,
    `https://mellenth.tech`,
  ].join("\n");

  return sendEmail({
    to: opts.to,
    subject: "Mellenth — Live Demo, Company Profile PDF & Next Steps",
    text,
  });
}
