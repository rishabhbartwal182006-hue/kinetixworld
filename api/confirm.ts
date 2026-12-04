import { createHmac, timingSafeEqual } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

type BusinessReport = {
  whatYouWant: string;
  whatIsPossible: string[];
  benefits: string[];
  timeline: string;
};

export type ConfirmPayload = {
  name: string;
  customerEmail: string;
  phone?: string;
  date: string;
  time: string;
  topic: string;
  report?: BusinessReport | null;
  calendarUrl?: string;
  exp: number;
};

function getSigningSecret(): string {
  return (
    process.env.BOOKING_SECRET ||
    process.env.RESEND_API_KEY ||
    process.env.RESENDAPIKEY ||
    process.env.GROQ_API_KEY ||
    'kinetixworld-fallback-secret'
  );
}

export function signBookingToken(payload: ConfirmPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSigningSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyBookingToken(token: string): ConfirmPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = createHmac('sha256', getSigningSecret()).update(data).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as ConfirmPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderReportHtml(report?: BusinessReport | null): string {
  if (!report) return '';
  return `
    <div style="margin-top:20px;padding:16px;border-radius:12px;background:#FAF9F6;border:1px solid #E5E7EB;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#6E5EB8;margin-bottom:8px;">
        Feasibility &amp; ROI Report (${escapeHtml(report.timeline)})
      </div>
      <p style="margin:0 0 10px;font-size:14px;color:#212529;"><strong>Goal:</strong> ${escapeHtml(report.whatYouWant)}</p>
      <div style="font-size:13px;font-weight:600;color:#212529;margin-bottom:4px;">What Is Possible:</div>
      <ul style="margin:0 0 10px;padding-left:18px;font-size:13px;color:#4B5563;">
        ${report.whatIsPossible.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
      </ul>
      <div style="font-size:13px;font-weight:600;color:#212529;margin-bottom:4px;">Expected Business Benefits:</div>
      <ul style="margin:0;padding-left:18px;font-size:13px;color:#4B5563;">
        ${report.benefits.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
      </ul>
    </div>
  `;
}

function buildCustomerConfirmationHtml(data: ConfirmPayload): string {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#FFFFFF;color:#212529;border:1px solid #E5E7EB;border-radius:16px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9C8DD4;">
        KinetixWorld &bull; Slot Confirmed
      </div>
      <h2 style="margin:6px 0 12px;font-size:22px;">Your Appointment Is Confirmed</h2>
      <p style="font-size:14px;color:#4B5563;line-height:1.6;">
        Hi ${escapeHtml(data.name)}, your consultation slot with KinetixWorld has been approved and confirmed.
      </p>
      <div style="margin:16px 0;padding:14px 16px;border-radius:12px;background:#F1EEFB;font-size:14px;">
        <div><strong>Date &amp; Time:</strong> ${escapeHtml(data.date)} at ${escapeHtml(data.time)}</div>
        <div style="margin-top:4px;"><strong>Topic:</strong> ${escapeHtml(data.topic)}</div>
      </div>
      ${
        data.calendarUrl
          ? `<p style="margin:16px 0;"><a href="${escapeHtml(data.calendarUrl)}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#9C8DD4;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:13px;">Add to Google Calendar</a></p>`
          : ''
      }
      ${renderReportHtml(data.report)}
      <p style="margin-top:20px;font-size:12px;color:#757575;">
        Need to reschedule? Reply directly to this email or write to hello@kinetixworld.xyz.
      </p>
    </div>
  `;
}

function sendHtml(res: ServerResponse, status: number, title: string, message: string, ok: boolean) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<!doctype html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${escapeHtml(title)} — KinetixWorld</title>
    </head>
    <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F1F3F5;font-family:Inter,Arial,sans-serif;color:#212529;padding:24px;">
      <div style="max-width:460px;width:100%;background:#FFFFFF;border:1px solid rgba(0,0,0,0.08);border-radius:20px;padding:32px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.06);">
        <div style="width:44px;height:44px;border-radius:12px;margin:0 auto 16px;display:grid;place-items:center;font-weight:800;font-size:18px;color:#FFF;background:${ok ? '#9C8DD4' : '#E77A73'};">
          ${ok ? '✓' : '!'}
        </div>
        <h1 style="margin:0 0 8px;font-size:20px;">${escapeHtml(title)}</h1>
        <p style="margin:0 0 20px;font-size:14px;color:#757575;line-height:1.6;">${escapeHtml(message)}</p>
        <a href="https://www.kinetixworld.xyz/" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#212529;color:#FFF;text-decoration:none;font-size:13px;font-weight:600;">Back to KinetixWorld</a>
      </div>
    </body>
  </html>`);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', `https://${req.headers.host || 'www.kinetixworld.xyz'}`);
  const token = url.searchParams.get('token') || '';

  const payload = verifyBookingToken(token);
  if (!payload) {
    return sendHtml(
      res,
      400,
      'Invalid or Expired Link',
      'This appointment confirmation link is invalid or has expired.',
      false
    );
  }

  const resendKey =
    process.env.RESEND_API_KEY ||
    process.env.RESENDAPIKEY ||
    process.env.VITE_RESEND_API_KEY;

  if (!resendKey) {
    return sendHtml(
      res,
      503,
      'Email Service Not Configured',
      'RESEND_API_KEY is missing in Vercel Environment Variables.',
      false
    );
  }

  const ownerEmail = process.env.OWNER_EMAIL || 'rishabhbartwal182006@gmail.com';
  const fromEmail = process.env.FROM_EMAIL || 'KinetixWorld <onboarding@resend.dev>';

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [payload.customerEmail],
        reply_to: ownerEmail,
        subject: `Slot Confirmed — KinetixWorld (${payload.date} at ${payload.time})`,
        html: buildCustomerConfirmationHtml(payload),
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return sendHtml(
        res,
        500,
        'Failed to Send Email',
        `Resend API error: ${errText}`,
        false
      );
    }

    return sendHtml(
      res,
      200,
      'Slot Confirmed & Client Notified',
      `Confirmation email for ${payload.date} at ${payload.time} has been sent to ${payload.name} (${payload.customerEmail}).`,
      true
    );
  } catch (err: any) {
    return sendHtml(
      res,
      500,
      'Confirmation Error',
      err?.message || 'Unexpected error sending confirmation email.',
      false
    );
  }
}
