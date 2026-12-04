import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FileText,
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

type BusinessReport = {
  whatYouWant: string;
  whatIsPossible: string[];
  benefits: string[];
  timeline: string;
};

type Message = {
  id: string;
  role: 'user' | 'agent';
  title?: string;
  text: string;
  items?: StructuredItem[];
  trace?: string[];
  action?: 'appointment-form' | 'report-card' | 'platforms' | 'booked' | null;
  report?: BusinessReport;
  calendarUrl?: string;
};

const QUICK_PROMPTS = [
  'Create a report for my business',
  'Book an appointment',
  'What can you build for my website?',
  'Show your live web platforms',
];

const TIME_SLOTS = ['10:00 AM', '12:00 PM', '03:00 PM', '06:00 PM', '08:00 PM'];

function buildGoogleCalendarUrl(title: string, date: string, time: string, details: string): string {
  const cleanDate = date.replace(/-/g, '');
  const match = time.match(/^(\d{2}):(\d{2})\s(AM|PM)$/);
  let hour = 10;
  let minute = 0;
  if (match) {
    hour = parseInt(match[1], 10);
    minute = parseInt(match[2], 10);
    if (match[3] === 'PM' && hour !== 12) hour += 12;
    if (match[3] === 'AM' && hour === 12) hour = 0;
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${cleanDate}T${pad(hour)}${pad(minute)}00`;
  const endHour = (hour + 1) % 24;
  const end = `${cleanDate}T${pad(endHour)}${pad(minute)}00`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title
  )}&dates=${start}/${end}&details=${encodeURIComponent(details)}`;
}

interface AgentWidgetProps {
  open: boolean;
  onToggle: (open: boolean) => void;
}

export const AgentWidget: React.FC<AgentWidgetProps> = ({ open, onToggle }) => {
  const todayIso = new Date().toISOString().split('T')[0];

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'agent',
      title: 'Kinetix AI Online',
      trace: ['endpoint:/api/agent → ready'],
      text: 'Describe your business to get a Feasibility & Benefit Report, or book an appointment directly.',
      items: [
        { label: 'Feasibility Report', detail: 'What is possible + expected ROI for your business' },
        { label: 'Appointment', detail: 'Pick a date & time slot right inside this chat' },
      ],
    },
  ]);

  const [activeModel, setActiveModel] = useState<string>('Live LLM Agent');
  const [remainingQuota, setRemainingQuota] = useState<number>(10);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastSendRef = useRef<number>(0);

  // Appointment Form State
  const [apptName, setApptName] = useState('');
  const [apptEmail, setApptEmail] = useState('');
  const [apptPhone, setApptPhone] = useState('');
  const [apptDate, setApptDate] = useState(todayIso);
  const [apptTime, setApptTime] = useState(TIME_SLOTS[1]);
  const [apptTopic, setApptTopic] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, thinking, open]);

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const now = Date.now();
    if (now - lastSendRef.current < 1200) return;
    lastSendRef.current = now;

    const userMsg: Message = {
      id: `u-${now}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setThinking(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
          content:
            m.role === 'user'
              ? m.text
              : JSON.stringify({
                  title: m.title,
                  text: m.text,
                  items: m.items,
                  report: m.report,
                }),
        }));

      const resp = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages }),
      });

      const data = await resp.json();

      if (!resp.ok) {
        const errTitle =
          resp.status === 429
            ? 'Rate Limit Reached'
            : data?.error === 'LLM_NOT_CONFIGURED'
              ? 'API Key Required'
              : 'Agent Error';
        const errDetail =
          data?.message ||
          'Add GROQ_API_KEY or GEMINI_API_KEY in Vercel Environment Variables and redeploy.';
        if (resp.status === 429) {
          setRemainingQuota(0);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'agent',
            title: errTitle,
            trace: [`endpoint:/api/agent → HTTP ${resp.status}`],
            text: errDetail,
            items:
              resp.status === 429
                ? [{ label: 'Cooldown', detail: `Try again in ${data?.retryAfterSec || 60}s` }]
                : [
                    { label: 'Provider Options', detail: 'GROQ_API_KEY or GEMINI_API_KEY' },
                    { label: 'Where to Add', detail: 'Vercel → Project Settings → Environment Variables' },
                  ],
          },
        ]);
        return;
      }

      if (data.model) setActiveModel(data.model);
      if (typeof data.rateLimit?.remainingMinute === 'number') {
        setRemainingQuota(data.rateLimit.remainingMinute);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'agent',
          title: data.title || 'Kinetix AI',
          text: data.text || '',
          items: Array.isArray(data.items) ? data.items : [],
          trace: Array.isArray(data.trace) ? data.trace : [],
          action: data.action || null,
          report: data.report || undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'agent',
          title: 'Connection Error',
          trace: ['endpoint:/api/agent → unreachable'],
          text: 'Could not reach /api/agent. Ensure it is deployed on Vercel with GROQ_API_KEY or GEMINI_API_KEY.',
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const handleCopyReport = async (msgId: string, report: BusinessReport) => {
    const formatted = [
      'KINETIXWORLD — AGENTIC AI FEASIBILITY REPORT',
      `What You Want: ${report.whatYouWant}`,
      '',
      'What Is Possible:',
      ...report.whatIsPossible.map((p) => `- ${p}`),
      '',
      'Business Benefits:',
      ...report.benefits.map((b) => `- ${b}`),
      '',
      `Estimated Timeline: ${report.timeline}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptName.trim() || !apptEmail.trim() || bookingLoading) return;

    setBookingLoading(true);
    const topic = apptTopic.trim() || 'Agentic AI Consultation';
    const latestReport = [...messages].reverse().find((m) => m.report)?.report || null;
    const conversationSummary = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => `${m.role === 'user' ? 'Client' : 'Kinetix AI'}: ${m.text}`)
      .join('\n');

    const calUrl = buildGoogleCalendarUrl(
      `KinetixWorld Appointment — ${apptName.trim()}`,
      apptDate,
      apptTime,
      `Topic: ${topic}\nEmail: ${apptEmail.trim()}${apptPhone.trim() ? `\nPhone: ${apptPhone.trim()}` : ''}`
    );

    let ownerNotified = false;
    let bookingError: string | null = null;
    try {
      const resp = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: apptName.trim(),
          customerEmail: apptEmail.trim(),
          phone: apptPhone.trim(),
          date: apptDate,
          time: apptTime,
          topic,
          report: latestReport,
          conversationSummary,
          calendarUrl: calUrl,
        }),
      });
      const rawText = await resp.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (!resp.ok) {
        bookingError = data?.message || `Server error (HTTP ${resp.status})`;
      } else {
        ownerNotified = Boolean(data?.ownerNotified);
      }
    } catch {
      bookingError = 'Network error reaching /api/book.';
    } finally {
      setBookingLoading(false);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        role: 'agent',
        title: ownerNotified
          ? 'Request Sent for Approval'
          : bookingError
            ? 'Booking Error'
            : 'Email Service Not Configured',
        trace: [
          `tool:book_appointment → ${apptDate} ${apptTime}`,
          ownerNotified
            ? 'tool:notify_owner → report_emailed'
            : bookingError
              ? `tool:notify_owner → ${bookingError}`
              : 'tool:notify_owner → RESEND_API_KEY missing',
        ],
        text: ownerNotified
          ? `Your request for ${apptDate} at ${apptTime} and project report have been sent to Rishabh for review. You will receive a confirmation email at ${apptEmail.trim()} once your slot is approved.`
          : bookingError
            ? `Could not send booking request: ${bookingError}`
            : `Your slot (${apptDate} at ${apptTime}) was logged, but automatic email delivery requires RESEND_API_KEY in Vercel Environment Variables.`,
        items: [
          { label: 'Client', detail: `${apptName.trim()} (${apptEmail.trim()})` },
          { label: 'Requested Slot', detail: `${apptDate} • ${apptTime}` },
          {
            label: 'Status',
            detail: ownerNotified
              ? 'Pending owner confirmation'
              : bookingError
                ? 'Failed to notify owner'
                : 'Waiting for email setup',
          },
        ],
        action: 'booked',
        calendarUrl: calUrl,
      },
    ]);
  };

  return (
    <>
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

      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[min(100vw-2rem,420px)] h-[590px] max-h-[86vh] bg-white rounded-3xl border border-black/[0.08] shadow-minimal-hover flex flex-col overflow-hidden animate-fade-up">
          {/* Header */}
          <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-black/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#9C8DD4] to-[#7F6EC4] text-white font-bold text-sm flex items-center justify-center shadow-purple-glow">
                K
              </div>
              <div>
                <div className="text-sm font-bold text-[#212529] flex items-center gap-1.5">
                  <span>Kinetix AI</span>
                  <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
                </div>
                <div className="text-[11px] font-mono text-[#757575] flex items-center gap-2">
                  <span className="truncate max-w-[160px]">{activeModel}</span>
                  <span>&bull;</span>
                  <span>{remainingQuota}/10 min</span>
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
                  <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-white/80 border border-black/[0.05] text-[10px] font-mono text-[#757575] space-y-0.5 max-w-[94%]">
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
                  <div className="w-[94%] bg-white rounded-2xl rounded-bl-sm p-3.5 border border-black/[0.06] shadow-minimal space-y-2.5">
                    {msg.title && (
                      <div className="text-xs font-bold uppercase tracking-wider text-[#6E5EB8] font-mono">
                        {msg.title}
                      </div>
                    )}
                    <p className="text-sm text-[#212529] leading-relaxed">{msg.text}</p>

                    {msg.items && msg.items.length > 0 && (
                      <div className="divide-y divide-black/[0.05] rounded-xl bg-[#FAF9F6] border border-black/[0.05]">
                        {msg.items.map((item) => (
                          <div key={item.label} className="px-3 py-2 flex flex-col gap-0.5">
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

                    {/* Structured Feasibility & Benefit Report Card */}
                    {msg.action === 'report-card' && msg.report && (
                      <div className="rounded-xl bg-[#FAF9F6] border border-[#9C8DD4]/30 p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6E5EB8]">
                            <FileText className="w-3.5 h-3.5" />
                            Feasibility &amp; ROI Report
                          </span>
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#F1EEFB] text-[#6E5EB8]">
                            {msg.report.timeline}
                          </span>
                        </div>

                        <div>
                          <div className="text-[11px] font-mono uppercase text-[#757575]">
                            What You Want
                          </div>
                          <p className="text-xs text-[#212529] mt-0.5">{msg.report.whatYouWant}</p>
                        </div>

                        <div>
                          <div className="text-[11px] font-mono uppercase text-[#757575]">
                            What Is Possible
                          </div>
                          <ul className="mt-1 space-y-1">
                            {msg.report.whatIsPossible.map((pt) => (
                              <li key={pt} className="text-xs text-[#212529] flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#9C8DD4] shrink-0 mt-0.5" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="text-[11px] font-mono uppercase text-[#757575]">
                            Business Benefits
                          </div>
                          <ul className="mt-1 space-y-1">
                            {msg.report.benefits.map((b) => (
                              <li key={b} className="text-xs text-[#212529] flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#4ADE80] shrink-0 mt-0.5" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => handleCopyReport(msg.id, msg.report!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.08] text-[11px] font-semibold text-[#212529] hover:bg-[#F1F3F5]"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-[#4ADE80]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy Report</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => sendQuery('Book an appointment for this report')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#9C8DD4] hover:bg-[#8A7BC7] text-white text-[11px] font-semibold"
                          >
                            <CalendarCheck className="w-3 h-3" />
                            <span>Book Appointment</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive Appointment Scheduler */}
                {msg.action === 'appointment-form' && (
                  <form
                    onSubmit={handleAppointmentSubmit}
                    className="mt-2 w-[94%] bg-white rounded-2xl p-3.5 border border-[#9C8DD4]/30 shadow-minimal space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6E5EB8]">
                      <CalendarCheck className="w-3.5 h-3.5" />
                      <span>Schedule Appointment</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        required
                        min={todayIso}
                        value={apptDate}
                        onChange={(e) => setApptDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                      />
                      <select
                        value={apptTime}
                        onChange={(e) => setApptTime(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="text"
                      required
                      value={apptName}
                      onChange={(e) => setApptName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <input
                      type="email"
                      required
                      value={apptEmail}
                      onChange={(e) => setApptEmail(e.target.value)}
                      placeholder="Your Email (for confirmation)"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <input
                      type="text"
                      value={apptPhone}
                      onChange={(e) => setApptPhone(e.target.value)}
                      placeholder="WhatsApp / Phone (optional)"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <input
                      type="text"
                      value={apptTopic}
                      onChange={(e) => setApptTopic(e.target.value)}
                      placeholder="Project / Business Goal"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#E9F2F7] text-xs text-[#212529] placeholder:text-[#757575] focus:outline-none focus:ring-2 focus:ring-[#9C8DD4]/50"
                    />
                    <button
                      type="submit"
                      disabled={bookingLoading}
                      className="w-full py-2 rounded-xl bg-[#9C8DD4] hover:bg-[#8A7BC7] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                    >
                      {bookingLoading ? 'Confirming & Sending...' : 'Confirm Appointment'}
                    </button>
                  </form>
                )}

                {msg.action === 'booked' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {msg.calendarUrl && (
                      <a
                        href={msg.calendarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#9C8DD4] text-white text-xs font-semibold"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Add to Google Calendar</span>
                      </a>
                    )}
                    <a
                      href={`mailto:${KINETIX_CONFIG.brand.email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F1EEFB] text-[#6E5EB8] text-xs font-semibold"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email Client</span>
                    </a>
                  </div>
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
                <span>Agent reasoning &amp; calling tools...</span>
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
              placeholder="Describe your business or book a call..."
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
