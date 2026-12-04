import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Send,
  Sparkles,
  X,
} from 'lucide-react';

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
  action?: 'appointment-form' | 'report-card' | 'platforms' | null;
  report?: BusinessReport;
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
      title: 'Kinetix AI',
      text: 'Describe your business to receive a tailored Feasibility & ROI Report, or schedule an appointment directly.',
      items: [
        { label: 'Feasibility Report', detail: 'Architecture & expected ROI for your business' },
        { label: 'Consultation', detail: 'Select a preferred date & time inside this chat' },
      ],
    },
  ]);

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
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'agent',
            title: resp.status === 429 ? 'Please Wait' : 'Temporarily Unavailable',
            text:
              resp.status === 429
                ? `You've sent several messages quickly. Please wait ${data?.retryAfterSec || 30} seconds before sending another.`
                : 'Our assistant is temporarily unavailable. Please try again in a moment.',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'agent',
          title: data.title || 'Kinetix AI',
          text: data.text || '',
          items: Array.isArray(data.items) ? data.items : [],
          action:
            data.action === 'appointment-form' ||
            data.action === 'report-card' ||
            data.action === 'platforms'
              ? data.action
              : null,
          report: data.report || undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'agent',
          title: 'Connection Issue',
          text: 'Unable to reach the assistant right now. Please check your connection and try again.',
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

    try {
      await fetch('/api/book', {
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
    } catch {
      // keep clean UX for visitor
    } finally {
      setBookingLoading(false);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now()}`,
        role: 'agent',
        title: 'Request Received',
        text: `Thank you, ${apptName.trim()}. Your appointment request for ${apptDate} at ${apptTime} has been submitted. You will receive a confirmation email at ${apptEmail.trim()} once your slot is reviewed.`,
      },
    ]);
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => onToggle(true)}
          aria-label="Open Kinetix AI"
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
                <div className="text-[11px] text-[#757575]">
                  Executive AI Concierge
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
                      {bookingLoading ? 'Submitting Request...' : 'Request Appointment'}
                    </button>
                  </form>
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

            {/* Clean 3-Dot Bouncing Loader */}
            {thinking && (
              <div className="bg-white rounded-2xl rounded-bl-sm px-4 py-3 border border-black/[0.06] shadow-minimal inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full bg-[#9C8DD4] animate-bounce"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-[#9C8DD4] animate-bounce"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-[#9C8DD4] animate-bounce"
                  style={{ animationDelay: '300ms' }}
                />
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
              placeholder="Ask about AI solutions or book a call..."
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
