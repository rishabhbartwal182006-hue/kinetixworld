import type { IncomingMessage, ServerResponse } from 'http';

type BusinessReport = {
  whatYouWant: string;
  whatIsPossible: string[];
  benefits: string[];
  timeline: string;
};

type BookingPayload = {
  name: string;
  customerEmail: string;
  phone?: string;
  date: string;
  time: string;
  topic: string;
  report?: BusinessReport | null;
  conversationSummary?: string;
  calendarUrl?: string;
};

const BOOKING_WINDOW_MS = 3_600_000; // 1 hour
const BOOKING_MAX_PER_HOUR = 5;
const bookingBuckets = new Map<string, number[]>();

function checkBookingRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = bookingBuckets.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < BOOKING_WINDOW_MS);
  if (recent.length >= BOOKING_MAX_PER_HOUR) {
    bookingBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  bookingBuckets.set(ip, recent);
  return true;
}

function getClientIp(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return req.socket?.remoteAddress || 'unknown';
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

function buildOwnerEmailHtml(data: BookingPayload): string {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#FFFFFF;color:#212529;border:1px solid #E5E7EB;border-radius:16px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9C8DD4;">
        KinetixWorld &bull; New Appointment
      </div>
      <h2 style="margin:6px 0 16px;font-size:22px;">Appointment Booked: ${escapeHtml(data.name)}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#757575;width:130px;">Date &amp; Time</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(data.date)} at ${escapeHtml(data.time)}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Client Email</td><td style="padding:6px 0;">${escapeHtml(data.customerEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Phone / WhatsApp</td><td style="padding:6px 0;">${escapeHtml(data.phone || 'Not provided')}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Topic</td><td style="padding:6px 0;">${escapeHtml(data.topic)}</td></tr>
      </table>
      ${renderReportHtml(data.report)}
      ${
        data.conversationSummary
          ? `<div style="margin-top:20px;padding:16px;border-radius:12px;background:#F1F3F5;">
               <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#757575;margin-bottom:6px;">AI Chat Summary</div>
               <pre style="margin:0;white-space:pre-wrap;font-family:Inter,Arial,sans-serif;font-size:13px;color:#212529;">${escapeHtml(data.conversationSummary)}</pre>
             </div>`
          : ''
      }
    </div>
  `;
}

function buildCustomerEmailHtml(data: BookingPayload): string {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#FFFFFF;color:#212529;border:1px solid #E5E7EB;border-radius:16px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9C8DD4;">
        KinetixWorld
      </div>
      <h2 style="margin:6px 0 12px;font-size:22px;">Your Appointment Is Confirmed</h2>
      <p style="font-size:14px;color:#4B5563;line-height:1.6;">
        Hi ${escapeHtml(data.name)}, thank you for scheduling a technical consultation with KinetixWorld. Here are your session details:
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
        Questions before we meet? Reply to this email or write to hello@kinetixworld.xyz.
      </p>
    </div>
  `;
}

async function sendResendEmail(
  apiKey: string,
  from: string,
  to: string,
  subject: string,
  html: string,
  replyTo?: string
) {
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Resend error (${resp.status}): ${errText}`);
  }
  return resp.json();
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  if (!checkBookingRateLimit(getClientIp(req))) {
    return sendJson(res, 429, {
      error: 'RATE_LIMITED',
      message: 'Too many booking requests. Please wait before submitting again.',
    });
  }

  try {
    const body: BookingPayload = req.body ?? (await readJsonBody(req));
    if (!body?.name?.trim() || !body?.customerEmail?.trim() || !body?.date || !body?.time) {
      return sendJson(res, 400, {
        error: 'INVALID_INPUT',
        message: 'Name, email, date, and time are required.',
      });
    }

    const resendKey =
      process.env.RESEND_API_KEY ||
      process.env.RESENDAPIKEY ||
      process.env.VITE_RESEND_API_KEY;
    const ownerEmail = process.env.OWNER_EMAIL || 'rishabhbartwal182006@gmail.com';
    const fromEmail = process.env.FROM_EMAIL || 'KinetixWorld <onboarding@resend.dev>';

    if (!resendKey) {
      return sendJson(res, 200, {
        ok: true,
        emailsSent: false,
        reason: 'RESEND_NOT_CONFIGURED',
      });
    }

    await Promise.all([
      sendResendEmail(
        resendKey,
        fromEmail,
        ownerEmail,
        `New Appointment: ${body.name.trim()} (${body.date} ${body.time})`,
        buildOwnerEmailHtml(body),
        body.customerEmail.trim()
      ),
      sendResendEmail(
        resendKey,
        fromEmail,
        body.customerEmail.trim(),
        `Appointment Confirmed — KinetixWorld (${body.date} at ${body.time})`,
        buildCustomerEmailHtml(body),
        ownerEmail
      ),
    ]);

    return sendJson(res, 200, {
      ok: true,
      emailsSent: true,
      ownerEmail,
      customerEmail: body.customerEmail.trim(),
    });
  } catch (err: any) {
    return sendJson(res, 500, {
      error: 'BOOKING_ERROR',
      message: err?.message || 'Failed to send booking emails.',
    });
  }
}
