import type { IncomingMessage, ServerResponse } from 'http';

type ChatTurn = {
  role: 'user' | 'assistant';
  content: string;
};

type BusinessReport = {
  whatYouWant: string;
  whatIsPossible: string[];
  benefits: string[];
  timeline: string;
};

type InquiryPrefill = {
  name?: string;
  email?: string;
  phone?: string;
  website?: string;
  goal?: string;
};

type AgentOutput = {
  title: string;
  text: string;
  items: { label: string; detail: string }[];
  trace: string[];
  action: 'inquiry-form' | 'report-card' | 'platforms' | null;
  report?: BusinessReport;
  prefill?: InquiryPrefill;
  model: string;
  rateLimit?: {
    remainingMinute: number;
    limitMinute: number;
  };
};

// ============================================================================
// In-Memory Per-IP Sliding Window Rate Limiter
// ============================================================================
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_PER_MIN = 10;
const RATE_LIMIT_HOUR_MS = 3_600_000; // 1 hour
const RATE_LIMIT_MAX_PER_HOUR = 40;

const ipBuckets = new Map<string, number[]>();

function checkRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSec: number;
  remainingMinute: number;
} {
  const now = Date.now();
  const prev = ipBuckets.get(ip) || [];
  const withinHour = prev.filter((ts) => now - ts < RATE_LIMIT_HOUR_MS);
  const withinMin = withinHour.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (withinMin.length >= RATE_LIMIT_MAX_PER_MIN) {
    const oldestMin = withinMin[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldestMin)) / 1000));
    ipBuckets.set(ip, withinHour);
    return { allowed: false, retryAfterSec, remainingMinute: 0 };
  }

  if (withinHour.length >= RATE_LIMIT_MAX_PER_HOUR) {
    const oldestHour = withinHour[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_HOUR_MS - (now - oldestHour)) / 1000));
    ipBuckets.set(ip, withinHour);
    return { allowed: false, retryAfterSec, remainingMinute: 0 };
  }

  withinHour.push(now);
  ipBuckets.set(ip, withinHour);
  return {
    allowed: true,
    retryAfterSec: 0,
    remainingMinute: Math.max(0, RATE_LIMIT_MAX_PER_MIN - (withinMin.length + 1)),
  };
}

function getClientIp(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

// ============================================================================
// Domain Knowledge & Agent Tools
// ============================================================================
const KINETIX_KNOWLEDGE = {
  company: 'KinetixWorld',
  founder: 'Rishabh Bartwal',
  email: 'hello@kinetixworld.xyz',
  portfolio: 'https://www.rishabhbartwal.cv/',
  capabilities: [
    {
      name: 'Website Conversion Agents',
      tag: 'Revenue',
      summary:
        'Embedded directly into your website to answer buyer questions, qualify intent, and book appointments 24/7.',
    },
    {
      name: 'Operations & CRM Automation',
      tag: 'Execution',
      summary:
        'Multi-step agentic pipelines connecting forms, spreadsheets, invoicing, WhatsApp, and internal APIs.',
    },
    {
      name: 'Private Knowledge Systems',
      tag: 'Intelligence',
      summary:
        'Custom RAG assistants grounded in your documentation, pricing, and policies with citation controls.',
    },
  ],
  process: [
    '01 Workflow Audit — Identify high-friction bottlenecks across your website and operations.',
    '02 System Architecture — Design agent logic, tool integrations, and strict guardrails.',
    '03 Stack Integration — Deploy into your live website, CRM, and messaging channels.',
    '04 Production Monitoring — Track conversion metrics and refine agent performance continuously.',
  ],
  platforms: [
    { name: 'PyColab (Online Coder)', category: 'Browser IDE', url: 'https://pycolab.onrender.com/' },
    { name: 'ExamOS Platform', category: 'Assessment Engine', url: 'https://examos-platform.onrender.com/' },
    { name: 'Digital Board', category: 'Interactive Canvas', url: 'https://blackboard-3.onrender.com/' },
    { name: 'Academic & Engineering Portfolio', category: 'Credentials', url: 'https://www.rishabhbartwal.cv/' },
  ],
};

const SYSTEM_PROMPT = `You are Kinetix AI, the autonomous website concierge and solutions architect for KinetixWorld (founded by Rishabh Bartwal, hello@kinetixworld.xyz).
You help business owners, startups, and parents understand what KinetixWorld builds, generate tailored Feasibility & ROI Reports, and submit custom AI project inquiries.

Rules:
1. Use your tools whenever the user asks about services, live platforms, wants a feasibility/benefit report for their business, or wants to request a custom build / quote / contact Rishabh.
2. When the user describes their business or asks "what is possible" / "create a report" / "what will benefit me", call \`generate_business_report\` with their details!
3. When the user wants a custom AI build, quote, demo, or to get started, call \`request_project_inquiry\` and extract ANY details they already mentioned (name, email, phone, website, goal).
4. Never ask the user to re-type details they already gave you—pass them in "prefill". NEVER put KinetixWorld's email (hello@kinetixworld.xyz) or Rishabh Bartwal into "prefill"—only include details the visitor explicitly typed for themselves, and leave any unmentioned field as "".
5. Always respond in STRICT JSON matching this exact schema (no markdown fences, no extra keys):
{
  "title": "Short 2-5 word heading",
  "text": "Concise 1-2 sentence executive summary",
  "items": [{ "label": "Short key", "detail": "Concise value" }],
  "action": "inquiry-form" | "report-card" | "platforms" | null,
  "prefill": {
    "name": "string if mentioned",
    "email": "string if mentioned",
    "phone": "string if mentioned",
    "website": "string if mentioned",
    "goal": "string if mentioned"
  },
  "report": {
    "whatYouWant": "1-sentence summary of their goal",
    "whatIsPossible": ["Concrete technical capability 1", "Concrete technical capability 2", "Concrete technical capability 3"],
    "benefits": ["Measurable business benefit 1", "Measurable business benefit 2", "Measurable business benefit 3"],
    "timeline": "e.g. 5-7 Days to Production"
  }
}
Only include "report" when "action" is "report-card". Only include "prefill" when "action" is "inquiry-form". Omit them otherwise.`;

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_kinetix_capabilities',
      description: 'Get KinetixWorld Agentic AI capabilities and 4-step deployment process.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_live_platforms',
      description: 'Get the live in-house web applications (PyColab, ExamOS, Digital Board, Portfolio).',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'generate_business_report',
      description:
        'Generate a structured Feasibility & Business Benefit Report explaining what the client wants, what Agentic AI can build for them, and how it benefits their business.',
      parameters: {
        type: 'object',
        properties: {
          businessType: { type: 'string', description: 'Industry or website type (e.g., clinic, coaching, e-commerce, agency)' },
          goal: { type: 'string', description: 'What the client wants to achieve or automate' },
        },
        required: ['goal'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_project_inquiry',
      description: 'Open or submit the custom AI project inquiry form using any details the user already shared in the chat.',
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Visitor name if mentioned' },
          email: { type: 'string', description: 'Visitor email if mentioned' },
          phone: { type: 'string', description: 'Visitor phone/WhatsApp if mentioned' },
          website: { type: 'string', description: 'Business or website URL if mentioned' },
          goal: { type: 'string', description: 'What they want to build or automate' },
        },
        required: ['goal'],
      },
    },
  },
];

function executeTool(name: string, args: Record<string, unknown>): string {
  if (name === 'get_kinetix_capabilities') {
    return JSON.stringify({
      capabilities: KINETIX_KNOWLEDGE.capabilities,
      process: KINETIX_KNOWLEDGE.process,
    });
  }
  if (name === 'get_live_platforms') {
    return JSON.stringify({ platforms: KINETIX_KNOWLEDGE.platforms });
  }
  if (name === 'generate_business_report') {
    return JSON.stringify({
      status: 'report_generated',
      businessType: args.businessType || 'Modern Business Website',
      goal: args.goal || 'Automate inquiries and operations',
      availableCapabilities: KINETIX_KNOWLEDGE.capabilities,
      instruction: 'Return action="report-card" with a tailored "report" object in your JSON.',
    });
  }
  if (name === 'request_project_inquiry') {
    return JSON.stringify({
      status: 'inquiry_form_ready',
      prefill: {
        name: args.name || '',
        email: args.email || '',
        phone: args.phone || '',
        website: args.website || '',
        goal: args.goal || 'Custom Agentic AI system',
      },
      email: KINETIX_KNOWLEDGE.email,
      instruction: 'Return action="inquiry-form" with "prefill" populated from any details the user already gave.',
    });
  }
  return JSON.stringify({ error: 'Unknown tool' });
}

function parseJsonResponse(raw: string): Omit<AgentOutput, 'trace' | 'model' | 'rateLimit'> {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(cleaned);
    const action =
      parsed.action === 'inquiry-form' ||
      parsed.action === 'report-card' ||
      parsed.action === 'platforms'
        ? parsed.action
        : null;

    const report: BusinessReport | undefined =
      action === 'report-card' && parsed.report
        ? {
            whatYouWant: String(parsed.report.whatYouWant || ''),
            whatIsPossible: Array.isArray(parsed.report.whatIsPossible)
              ? parsed.report.whatIsPossible.map(String).slice(0, 4)
              : [],
            benefits: Array.isArray(parsed.report.benefits)
              ? parsed.report.benefits.map(String).slice(0, 4)
              : [],
            timeline: String(parsed.report.timeline || '5-7 Days'),
          }
        : undefined;

    const rawEmail = typeof parsed.prefill?.email === 'string' ? parsed.prefill.email.trim() : '';
    const safeEmail =
      rawEmail &&
      !rawEmail.toLowerCase().includes('kinetixworld.xyz') &&
      !rawEmail.toLowerCase().includes('rishabhbartwal')
        ? rawEmail
        : undefined;

    const rawName = typeof parsed.prefill?.name === 'string' ? parsed.prefill.name.trim() : '';
    const safeName =
      rawName && !rawName.toLowerCase().includes('rishabh bartwal') ? rawName : undefined;

    const prefill: InquiryPrefill | undefined =
      action === 'inquiry-form' && parsed.prefill
        ? {
            name: safeName,
            email: safeEmail,
            phone: typeof parsed.prefill.phone === 'string' && parsed.prefill.phone.trim() ? parsed.prefill.phone.trim() : undefined,
            website: typeof parsed.prefill.website === 'string' && parsed.prefill.website.trim() ? parsed.prefill.website.trim() : undefined,
            goal: typeof parsed.prefill.goal === 'string' && parsed.prefill.goal.trim() ? parsed.prefill.goal.trim() : undefined,
          }
        : undefined;

    return {
      title: typeof parsed.title === 'string' ? parsed.title : 'Kinetix AI',
      text: typeof parsed.text === 'string' ? parsed.text : raw,
      items: Array.isArray(parsed.items) ? parsed.items.slice(0, 5) : [],
      action,
      report,
      prefill,
    };
  } catch {
    return {
      title: 'Kinetix AI',
      text: raw.slice(0, 450),
      items: [],
      action: null,
    };
  }
}

async function runGroqAgent(messages: ChatTurn[], apiKey: string): Promise<AgentOutput> {
  const candidates = [
    process.env.GROQ_MODEL,
    'openai/gpt-oss-20b',
    'openai/gpt-oss-120b',
    'llama-3.3-70b-versatile',
  ].filter((m): m is string => Boolean(m));

  let lastError: Error | null = null;

  for (const model of candidates) {
    try {
      const trace: string[] = [`llm:groq/${model}`];
      const conversation: any[] = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages];

      for (let step = 0; step < 3; step++) {
        const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: conversation,
            tools: TOOLS,
            tool_choice: 'auto',
            temperature: 0.2,
            max_tokens: 900,
          }),
        });

        if (!resp.ok) {
          const errText = await resp.text();
          // If tool-calling format failed (400), retry this same model without tools using JSON mode
          if (resp.status === 400) {
            const fallbackResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model,
                messages: [
                  {
                    role: 'system',
                    content: `${SYSTEM_PROMPT}\n\nVerified KinetixWorld Context:\n${JSON.stringify(KINETIX_KNOWLEDGE)}`,
                  },
                  ...messages,
                ],
                response_format: { type: 'json_object' },
                temperature: 0.2,
                max_tokens: 900,
              }),
            });
            if (fallbackResp.ok) {
              const fbData: any = await fallbackResp.json();
              const fbContent = fbData.choices?.[0]?.message?.content || '';
              trace.push('mode:structured_json → verified');
              const structured = parseJsonResponse(fbContent);
              return { ...structured, trace, model: `groq/${model}` };
            }
          }
          throw new Error(`Groq API error (${resp.status}): ${errText}`);
        }

        const data: any = await resp.json();
        const msg = data.choices?.[0]?.message;
        if (!msg) throw new Error('Empty Groq response');

        if (msg.tool_calls && msg.tool_calls.length > 0) {
          conversation.push(msg);
          for (const tc of msg.tool_calls) {
            const fnName = tc.function?.name || 'unknown';
            let fnArgs: Record<string, unknown> = {};
            try {
              fnArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
            } catch {
              fnArgs = {};
            }
            trace.push(`tool:${fnName} → executed`);
            const result = executeTool(fnName, fnArgs);
            conversation.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: result,
            });
          }
          continue;
        }

        const structured = parseJsonResponse(msg.content || '');
        return { ...structured, trace, model: `groq/${model}` };
      }
    } catch (err: any) {
      lastError = err;
    }
  }

  throw lastError || new Error('All Groq models failed');
}

async function runGeminiAgent(messages: ChatTurn[], apiKey: string): Promise<AgentOutput> {
  const model = 'gemini-2.0-flash';
  const trace: string[] = [`llm:${model}`];

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const contextPrompt = `${SYSTEM_PROMPT}\n\nVerified KinetixWorld Context:\n${JSON.stringify(KINETIX_KNOWLEDGE)}`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: contextPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API error (${resp.status}): ${errText}`);
  }

  const data: any = await resp.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Empty Gemini response');

  trace.push('schema:structured_json → verified');
  const structured = parseJsonResponse(text);
  return { ...structured, trace, model };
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

function sendJson(res: ServerResponse, status: number, payload: unknown, extraHeaders?: Record<string, string>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req);
  const rl = checkRateLimit(clientIp);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      {
        error: 'RATE_LIMITED',
        retryAfterSec: rl.retryAfterSec,
        message: `Rate limit reached (${RATE_LIMIT_MAX_PER_MIN} messages/min). Please wait ${rl.retryAfterSec}s before sending another message.`,
      },
      {
        'Retry-After': String(rl.retryAfterSec),
        'X-RateLimit-Limit': String(RATE_LIMIT_MAX_PER_MIN),
        'X-RateLimit-Remaining': '0',
      }
    );
  }

  try {
    const body = req.body ?? (await readJsonBody(req));
    const rawMessages: ChatTurn[] = Array.isArray(body?.messages) ? body.messages : [];
    const messages = rawMessages.slice(-12); // keep context fast and bounded

    if (messages.length === 0) {
      return sendJson(res, 400, { error: 'messages array is required' });
    }

    const groqKey =
      process.env.GROQ_API_KEY ||
      process.env.GROQAPIKEY ||
      process.env.VITE_GROQ_API_KEY;
    const geminiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GEMINIAPIKEY ||
      process.env.VITE_GEMINI_API_KEY;

    if (groqKey) {
      const result = await runGroqAgent(messages, groqKey);
      return sendJson(
        res,
        200,
        {
          ...result,
          rateLimit: {
            remainingMinute: rl.remainingMinute,
            limitMinute: RATE_LIMIT_MAX_PER_MIN,
          },
        },
        {
          'X-RateLimit-Limit': String(RATE_LIMIT_MAX_PER_MIN),
          'X-RateLimit-Remaining': String(rl.remainingMinute),
        }
      );
    }

    if (geminiKey) {
      const result = await runGeminiAgent(messages, geminiKey);
      return sendJson(
        res,
        200,
        {
          ...result,
          rateLimit: {
            remainingMinute: rl.remainingMinute,
            limitMinute: RATE_LIMIT_MAX_PER_MIN,
          },
        },
        {
          'X-RateLimit-Limit': String(RATE_LIMIT_MAX_PER_MIN),
          'X-RateLimit-Remaining': String(rl.remainingMinute),
        }
      );
    }

    return sendJson(res, 503, {
      error: 'LLM_NOT_CONFIGURED',
      message: 'Add GROQ_API_KEY or GEMINI_API_KEY in Vercel Project Settings → Environment Variables.',
    });
  } catch (err: any) {
    return sendJson(res, 500, {
      error: 'AGENT_ERROR',
      message: err?.message || 'Unexpected agent error',
    });
  }
}
