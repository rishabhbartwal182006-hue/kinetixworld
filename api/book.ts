import { createHmac } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

type BusinessReport = {
  whatYouWant: string;
  whatIsPossible: string[];
  benefits: string[];
  timeline: string;
};

type InquiryPayload = {
  name: string;
  customerEmail: string;
  phone?: string;
  website?: string;
  goal: string;
  report?: BusinessReport | null;
  conversationSummary?: string;
};

type ConfirmPayload = {
  name: string;
  customerEmail: string;
  phone?: string;
  website?: string;
  goal: string;
  report?: BusinessReport | null;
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

function signInquiryToken(payload: ConfirmPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSigningSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

const INQUIRY_WINDOW_MS = 3_600_000;
const INQUIRY_MAX_PER_HOUR = 8;
const inquiryBuckets = new Map<string, number[]>();

function checkInquiryRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = inquiryBuckets.get(ip) || [];
  const recent = prev.filter((ts) => now - ts < INQUIRY_WINDOW_MS);
  if (recent.length >= INQUIRY_MAX_PER_HOUR) {
    inquiryBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  inquiryBuckets.set(ip, recent);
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
        Client Feasibility &amp; ROI Report (${escapeHtml(report.timeline)})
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

function buildOwnerApprovalEmailHtml(data: InquiryPayload, confirmUrl: string): string {
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#FFFFFF;color:#212529;border:1px solid #E5E7EB;border-radius:16px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#9C8DD4;">
        KinetixWorld &bull; New Project Inquiry
      </div>
      <h2 style="margin:6px 0 8px;font-size:22px;">Project Inquiry from ${escapeHtml(data.name)}</h2>
      <p style="margin:0 0 16px;font-size:13px;color:#757575;">
        The client has <strong>not</strong> received a confirmation email yet. Review their requirements and click below to approve and notify them.
      </p>

      <div style="margin:18px 0;">
        <a href="${escapeHtml(confirmUrl)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#9C8DD4;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;">
          Approve Inquiry &amp; Notify Client
        </a>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#757575;width:140px;">Client Name</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(data.name)}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Client Email</td><td style="padding:6px 0;">${escapeHtml(data.customerEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Phone / WhatsApp</td><td style="padding:6px 0;">${escapeHtml(data.phone || 'Not provided')}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Website / Business</td><td style="padding:6px 0;">${escapeHtml(data.website || 'Not provided')}</td></tr>
        <tr><td style="padding:6px 0;color:#757575;">Project Goal</td><td style="padding:6px 0;">${escapeHtml(data.goal)}</td></tr>
      </table>

      ${renderReportHtml(data.report)}

      ${
        data.conversationSummary
          ? `<div style="margin-top:20px;padding:16px;border-radius:12px;background:#F1F3F5;">
               <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#757575;margin-bottom:6px;">Client AI Chat Transcript</div>
               <pre style="margin:0;white-space:pre-wrap;font-family:Inter,Arial,sans-serif;font-size:13px;color:#212529;">${escapeHtml(data.conversationSummary)}</pre>
             </div>`
          : ''
      }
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

  if (!checkInquiryRateLimit(getClientIp(req))) {
    return sendJson(res, 429, {
      error: 'RATE_LIMITED',
      message: 'Too many requests. Please wait before submitting again.',
    });
  }

  try {
    const body: InquiryPayload = req.body ?? (await readJsonBody(req));
    if (!body?.name?.trim() || !body?.customerEmail?.trim()) {
      return sendJson(res, 400, {
        error: 'INVALID_INPUT',
        message: 'Name and email are required.',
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
        ownerNotified: false,
        reason: 'RESEND_NOT_CONFIGURED',
      });
    }

    const host = req.headers.host || 'www.kinetixworld.xyz';
    const proto = host.includes('localhost') ? 'http' : 'https';

    const token = signInquiryToken({
      name: body.name.trim(),
      customerEmail: body.customerEmail.trim(),
      phone: body.phone?.trim(),
      website: body.website?.trim(),
      goal: body.goal?.trim() || 'Custom Agentic AI system',
      report: body.report || null,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    const confirmUrl = `${proto}://${host}/api/confirm?token=${encodeURIComponent(token)}`;

    await sendResendEmail(
      resendKey,
      fromEmail,
      ownerEmail,
      `[New AI Inquiry] ${body.name.trim()} — ${body.website?.trim() || 'KinetixWorld'}`,
      buildOwnerApprovalEmailHtml(body, confirmUrl),
      body.customerEmail.trim()
    );

    return sendJson(res, 200, {
      ok: true,
      ownerNotified: true,
    });
  } catch (err: any) {
    return sendJson(res, 500, {
      error: 'INQUIRY_ERROR',
      message: err?.message || 'Failed to send inquiry.',
    });
  }
}
