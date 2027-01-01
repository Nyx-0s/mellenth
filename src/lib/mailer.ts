import nodemailer from "nodemailer";

interface MailPayload {
  subject: string;
  text: string;
  replyTo?: string;
}

export async function sendFounderNotification(payload: MailPayload): Promise<{
  sent: boolean;
  reason?: string;
}> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || user;
  const to = process.env.CONTACT_TO?.trim() || from;

  if (!host || !user || !pass || !from || !to) {
    return { sent: false, reason: "smtp_not_configured" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to,
      replyTo: payload.replyTo,
      subject: payload.subject,
      text: payload.text,
    });

    return { sent: true };
  } catch (err) {
    console.error("[mailer] send failed:", err);
    return { sent: false, reason: err instanceof Error ? err.message : "send_error" };
  }
}
