import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Cpu,
  Mail,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { KINETIX_CONFIG } from '../data/kinetixConfig';

type StructuredItem = {
  label: string;
  detail: string;
};

type Message = {
  id: string;
  role: 'user' | 'agent';
  title?: string;
  text: string;
  items?: StructuredItem[];
  trace?: string[];
  action?: 'booking-form' | 'platforms' | 'booked';
};

const QUICK_PROMPTS = [
  'What can you build for my website?',
  'How does deployment work?',
  'Show your live web platforms',
  'Book a consultation',
];

function buildAgentResponse(input: string): {
  title: string;
  text: string;
  items?: StructuredItem[];
  trace: string[];
  action?: Message['action'];
} {
  const q = input.toLowerCase();

  if (
    q.includes('book') ||
    q.includes('consult') ||
    q.includes('call') ||
    q.includes('price') ||
    q.includes('quote') ||
    q.includes('hire')
  ) {
    return {
      title: 'Consultation & Scoping',
      trace: [
        'tool:qualify_intent → consultation_request',
        'tool:load_booking_card → ready',
      ],
      text: 'Provide your details below to generate a direct technical scoping brief.',
      items: [
        { label: 'Turnaround', detail: 'Response within 24 hours' },
        { label: 'Scope', detail: 'Website audit, architecture & timeline' },
      ],
      action: 'booking-form',
    };
  }

  if (
    q.includes('platform') ||
    q.includes('class') ||
    q.includes('coder') ||
    q.includes('exam') ||
    q.includes('board') ||
    q.includes('student') ||
    q.includes('parent')
  ) {
    return {
      title: 'In-House Web Platforms',
      trace: [
        'tool:fetch_platforms → 4 live systems',
        'tool:format_summary → verified',
      ],
      text: 'Four full-stack web applications engineered and operated daily:',
      items: KINETIX_CONFIG.platforms.map((p) => ({
        label: p.name,
        detail: p.category,
      })),
      action: 'platforms',
    };
  }

  if (
    q.includes('how') ||
    q.includes('process') ||
    q.includes('deploy') ||
    q.includes('time') ||
    q.includes('work')
  ) {
    return {
      title: '4-Step Deployment Pipeline',
      trace: [
        'tool:read_architecture → 4-step deployment',
        'tool:synthesize_response → ready',
      ],
      text: 'Structured rollout from initial audit to live autonomous operation:',
      items: KINETIX_CONFIG.process.map((p) => ({
        label: `${p.step} • ${p.title}`,
        detail: p.description,
      })),
    };
  }

  if (
    q.includes('build') ||
    q.includes('website') ||
    q.includes('agent') ||
    q.includes('offer') ||
    q.includes('service')
  ) {
    return {
      title: 'Agentic AI Capabilities',
      trace: [
        'tool:query_capabilities → 3 core systems',
        'tool:match_use_case → website_agentic_ai',
      ],
      text: 'Core systems engineered for client websites and operations:',
      items: KINETIX_CONFIG.capabilities.map((c) => ({
        label: c.name,
        detail: c.tag,
      })),
    };
  }

  return {
    title: 'Kinetix AI Concierge',
    trace: [
      'tool:search_knowledge → kinetixworld_core',
      'tool:compose_reply → verified',
    ],
    text: 'Select a topic below or ask a specific question:',
    items: [
      { label: 'Capabilities', detail: 'Website agents, CRM automation & RAG' },
      { label: 'Deployment', detail: '4-step audit-to-production process' },
      { label: 'Platforms', detail: 'Online Coder, Exam Engine & Digital Board' },
    ],
  };
}

interface AgentWidgetProps {
  open: boolean;
  onToggle: (open: boolean) => void;
}

export const AgentWidget: React.FC<AgentWidgetProps> = ({ open, onToggle }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'agent',
      title: 'Kinetix AI Online',
      trace: ['engine:deterministic_router → ready'],
      text: 'Ask how we deploy Agentic AI for your business, review our in-house platforms, or start a consultation brief.',
      items: [
        { label: 'Capabilities', detail: '24/7 Website & Operations Agents' },
        { label: 'Action', detail: 'Instant lead qualification & scoping' },
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadBusiness, setLeadBusiness] = useState('');
  const [leadGoal, setLeadGoal] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, thinking, open]);

  const sendQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    setTimeout(() => {
      const reply = buildAgentResponse(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'agent',
          title: reply.title,
          text: reply.text,
          items: reply.items,
          trace: reply.trace,
          action: reply.action,
        },
      ]);
      setThinking(false);
    }, 380);
  };

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim()) return;

    const subject = encodeURIComponent(
      `Agentic AI Consultation — ${leadName.trim()}${leadBusiness.trim() ? ` (${leadBusiness.trim()})` : ''}`
    );
    const body = encodeURIComponent(
      `Name: ${leadName.trim()}\nBusiness/Website: ${leadBusiness.trim() || 'N/A'}\nGoal: ${leadGoal.trim() || 'Custom Agentic AI deployment'}`
    );

    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        role: 'agent',
        title: 'Brief Prepared',
        trace: [
          `tool:qualify_lead → ${leadName.trim()}`,
          'tool:prepare_handoff → email_ready',
        ],
        text: 'Your structured consultation brief is ready to send:',
        items: [
          { label: 'Contact', detail: leadName.trim() },
          { label: 'Website', detail: leadBusiness.trim() || 'Not specified' },
          { label: 'Objective', detail: leadGoal.trim() || 'Custom Agentic AI' },
        ],
        action: 'booked',
      },
    ]);

    window.location.href = `mailto:${KINETIX_CONFIG.brand.email}?subject=${subject}&body=${body}`;
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          onClick={() => onToggle(true)}
          aria-label="Open Kinetix AI Agent"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#212529] hover:bg-[#111315] text-white shadow-minimal-hover border border-white/10 transition-all hover:-translate-y-0.5"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#4ADE80]" />
          </span>
          <Sparkles className="w-4 h-4 text-[#A99DD8]" />
          <span className="text-sm font-semibold">Ask Kinetix AI</span>
        </button>
      )}

      {/* Agentic AI Panel */}
      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[min(100vw-2rem,400px)] h-[560px] max-h-[84vh] bg-white rounded-3xl border border-black/[0.08] shadow-minimal-hover flex flex-col overflow-hidden animate-fade-up">
          {/* Header */}
          <div className="px-5 py-4 bg-[#FAF9F6] border-b border-black/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#9C8DD4] to-[#7F6EC4] text-white font-bold text-sm flex items-center justify-center shadow-purple-glow">
                K
              </div>
              <div>
                <div className="text-sm font-bold text-[#212529] flex items-center gap-1.5">
                  <span>Kinetix AI</span>
                  <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
                </div>
                <div className="text-[11px] font-mono text-[#757575]">
                  Structured Website Agent
                </div>
              </div>
            </div>

            <button
              onClick={() => onToggle(false)}
              aria-label="Close Kinetix AI"
              className="p-1.5 rounded-lg text-[#757575] hover:bg-[#F1F3F5] hover:text-[#212529] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#F1F3F5]/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                {msg.trace && msg.trace.length > 0 && (
                  <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-white/80 border border-black/[0.05] text-[10px] font-mono text-[#757575] space-y-0.5 max-w-[92%]">
                    {msg.trace.map((t) => (
                      <div key={t} className="flex items-center gap-1.5">
                        <Cpu className="w-3 h-3 text-[#9C8DD4] shrink-0" />
                        <span className="truncate">{t}</span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.role === 'user' ? (
                  <div className="px-4 py-2.5 rounded-2xl rounded-br-sm text-sm leading-relaxed max-w-[88%] bg-[#9C8DD4] text-white">
                    {msg.text}
                  </div>
                ) : (
                  <div className="w-[92%] bg-white rounded-2xl rounded-bl-sm p-3.5 border border-black/[0.06] shadow-minimal space-y-2.5">
                    {msg.title && (
                      <div className="text-xs font-bold uppercase tracking-wider text-[#6E5EB8] font-mono">
                        {msg.title}
                      </div>
                    )}
                    <p className="text-sm text-[#212529] leading-relaxed">{msg.text}</p>

                    {msg.items && msg.items.length > 0 && (
                      <div className="divide-y divide-black/[0.05] rounded-xl bg-[#FAF9F6] border border-black/[0.05]">
                        {msg.items.map((item) => (
                          <div
                            key={item.label}
                            className="px-3 py-2 flex flex-col gap-0.5"
                          >
                            <span className="text-xs font-semibold text-[#212529]">
                              {item.label}
                            </span>
                            <span className="text-xs text-[#757575] leading-snug">
                              {item.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Consultation Form Action */}
                {msg.action === 'booking-form' && (
                  <form
                    onSubmit={handleBookingSubmit}
                    className="mt-2 w-[92%] bg-white rounded-2xl p-3.5 border border-[#9C8DD4]/30 shadow-minimal space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6E5EB8]">
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Quick Consultation Brief</span>
                    </div>
                    <input
                      type="text"
                      required
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <input
                      type="text"
                      value={leadBusiness}
                      onChange={(e) => setLeadBusiness(e.target.value)}
                      placeholder="Business / Website URL"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <input
                      type="text"
                      value={leadGoal}
                      onChange={(e) => setLeadGoal(e.target.value)}
                      placeholder="What should the AI automate?"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-[#9C8DD4] hover:bg-[#8A7BC7] text-white text-xs font-semibold transition-colors"
                    >
                      Send Consultation Request
                    </button>
                  </form>
                )}

                {msg.action === 'booked' && (
                  <a
                    href={`mailto:${KINETIX_CONFIG.brand.email}`}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F1EEFB] text-[#6E5EB8] text-xs font-semibold"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Open Email Client</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                  </a>
                )}

                {msg.action === 'platforms' && (
                  <a
                    href="#platforms"
                    onClick={() => onToggle(false)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F1EEFB] text-[#6E5EB8] text-xs font-semibold"
                  >
                    <span>Jump to Platforms</span>
                    <ArrowRight className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}

            {thinking && (
              <div className="flex items-center gap-2 text-xs font-mono text-[#757575] px-2">
                <MessageSquare className="w-3.5 h-3.5 text-[#9C8DD4] animate-pulse" />
                <span>Executing structured response...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 bg-white border-t border-black/[0.05] flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                onClick={() => sendQuery(qp)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#F1F3F5] hover:bg-[#F1EEFB] hover:text-[#6E5EB8] text-[11px] font-medium text-[#757575] transition-colors"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-3 bg-white border-t border-black/[0.06] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Kinetix AI..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[#E9F2F7] text-sm text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#9C8DD4] hover:bg-[#8A7BC7] disabled:opacity-40 text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
