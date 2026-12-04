import type { IncomingMessage, ServerResponse } from 'http';

type ChatTurn = {
  role: 'user' | 'assistant';
  content: string;
};

type AgentOutput = {
  title: string;
  text: string;
  items: { label: string; detail: string }[];
  trace: string[];
  action: 'booking-form' | 'platforms' | 'booked' | null;
  model: string;
};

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
        'Embedded directly into your website to answer buyer questions, qualify intent, and book consultations 24/7.',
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

const SYSTEM_PROMPT = `You are Kinetix AI, the autonomous website concierge for KinetixWorld (founded by Rishabh Bartwal, hello@kinetixworld.xyz).
You help business owners, startups, and parents understand what KinetixWorld builds and qualify leads for custom Agentic AI deployments.

You MUST use your tools when answering questions about KinetixWorld's services, deployment process, or live web platforms, or when the user wants to book a consultation.
Always respond in STRICT JSON matching this exact schema (no markdown fences, no extra keys):
{
  "title": "Short 2-4 word heading",
  "text": "Concise 1-2 sentence executive summary",
  "items": [{ "label": "Short key", "detail": "Concise value" }],
  "action": "booking-form" | "platforms" | null
}
Set "action" to "booking-form" when the user wants pricing, a quote, consultation, or to hire KinetixWorld.
Set "action" to "platforms" when the user asks about live web apps, classes, coding, exams, or portfolio.
Keep every word sharp and executive.`;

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
      name: 'open_consultation_brief',
      description: 'Trigger the inline consultation booking form when a visitor wants a quote, call, or custom build.',
      parameters: {
        type: 'object',
        properties: {
          intent: { type: 'string', description: 'Short summary of what the visitor wants to build' },
        },
        required: ['intent'],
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
  if (name === 'open_consultation_brief') {
    return JSON.stringify({
      status: 'booking_form_ready',
      intent: args.intent || 'custom_agentic_ai',
      email: KINETIX_KNOWLEDGE.email,
    });
  }
  return JSON.stringify({ error: 'Unknown tool' });
}

function parseJsonResponse(raw: string): Omit<AgentOutput, 'trace' | 'model'> {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(cleaned);
    return {
      title: typeof parsed.title === 'string' ? parsed.title : 'Kinetix AI',
      text: typeof parsed.text === 'string' ? parsed.text : raw,
      items: Array.isArray(parsed.items) ? parsed.items.slice(0, 5) : [],
      action:
        parsed.action === 'booking-form' || parsed.action === 'platforms'
          ? parsed.action
          : null,
    };
  } catch {
    return {
      title: 'Kinetix AI',
      text: raw.slice(0, 400),
      items: [],
      action: null,
    };
  }
}

async function runGroqAgent(messages: ChatTurn[], apiKey: string): Promise<AgentOutput> {
  const model = 'llama-3.3-70b-versatile';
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
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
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

  throw new Error('Agent exceeded tool-calling steps');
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

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  try {
    const body = req.body ?? (await readJsonBody(req));
    const messages: ChatTurn[] = Array.isArray(body?.messages) ? body.messages : [];

    if (messages.length === 0) {
      return sendJson(res, 400, { error: 'messages array is required' });
    }

    const groqKey = process.env.GROQ_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (groqKey) {
      const result = await runGroqAgent(messages, groqKey);
      return sendJson(res, 200, result);
    }

    if (geminiKey) {
      const result = await runGeminiAgent(messages, geminiKey);
      return sendJson(res, 200, result);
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
