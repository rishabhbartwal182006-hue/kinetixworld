import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  ExternalLink,
  Layers,
  Mail,
  PenTool,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { KINETIX_CONFIG, WebAppItem } from '../data/kinetixConfig';
import { AgentWidget } from './AgentWidget';

const APP_ICONS: Record<WebAppItem['iconName'], React.ReactNode> = {
  code: <Code2 className="w-5 h-5 text-[#7F6EC4]" />,
  clipboard: <ClipboardCheck className="w-5 h-5 text-[#7F6EC4]" />,
  pen: <PenTool className="w-5 h-5 text-[#7F6EC4]" />,
  book: <BookOpen className="w-5 h-5 text-[#7F6EC4]" />,
};

const CAPABILITY_ICONS = [
  <Layers key="layers" className="w-5 h-5 text-[#7F6EC4]" />,
  <Workflow key="wf" className="w-5 h-5 text-[#7F6EC4]" />,
  <Cpu key="cpu" className="w-5 h-5 text-[#7F6EC4]" />,
];

export const LandingPage: React.FC = () => {
  const { brand, hero, impactVideo, capabilities, process, platforms, about } = KINETIX_CONFIG;
  const [agentOpen, setAgentOpen] = useState(false);
  const [inquirySignal, setInquirySignal] = useState(0);

  const openInquiry = () => {
    setAgentOpen(true);
    setInquirySignal((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-[#F1F3F5] text-[#212529] overflow-x-hidden">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#F1F3F5]/85 border-b border-black/[0.06]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <a href="#" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#9C8DD4] to-[#7F6EC4] text-white font-bold flex items-center justify-center shadow-purple-glow text-sm">
              K
            </div>
            <span className="font-bold tracking-tight text-lg text-[#212529]">
              {brand.name}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#757575]">
            <a href="#capabilities" className="hover:text-[#212529] transition-colors">Capabilities</a>
            <a href="#process" className="hover:text-[#212529] transition-colors">Process</a>
            <a href="#platforms" className="hover:text-[#212529] transition-colors">Platforms</a>
            <a href="#about" className="hover:text-[#212529] transition-colors">Leadership</a>
          </nav>

          <a
            href="#contact"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#212529] hover:bg-[#111315] text-white text-sm font-medium transition-all"
          >
            <span>Contact</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Hero + High-Impact Seamless Video */}
      <section className="relative pt-16 pb-20 px-6 bg-gradient-to-b from-[#F1F3F5] via-[#EEF0F8] to-[#FAF9F6] overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.3]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.04) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />
        <div className="absolute -top-24 right-[12%] w-80 h-80 rounded-full bg-[#9C8DD4]/20 blur-3xl animate-orb pointer-events-none" />

        <div className="relative max-w-5xl mx-auto text-center animate-fade-up">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border border-black/[0.07] shadow-minimal text-xs font-mono uppercase tracking-wider text-[#757575] mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#9C8DD4]" />
            <span>{hero.eyebrow}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#212529] leading-[1.08] mb-5 max-w-4xl mx-auto">
            {hero.headline}
          </h1>

          <p className="text-base sm:text-lg text-[#757575] max-w-2xl mx-auto mb-8 leading-relaxed">
            {hero.subheadline}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 mb-14">
            <a
              href="#contact"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#9C8DD4] hover:bg-[#8A7BC7] text-white font-semibold shadow-purple-glow transition-all hover:-translate-y-0.5"
            >
              <span>{hero.primaryCta}</span>
              <ArrowRight className="w-4 h-4" />
            </a>

            <button
              onClick={() => setAgentOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-[#FAF9F6] text-[#212529] font-semibold border border-black/[0.08] shadow-minimal transition-all hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 text-[#9C8DD4]" />
              <span>Test Live AI Agent</span>
            </button>
          </div>

          {/* Seamless Auto-Playing Hero Video Frame (No Controls) */}
          <div className="max-w-5xl mx-auto">
            <div className="relative rounded-3xl p-2 bg-white/80 backdrop-blur-sm border border-black/[0.08] shadow-minimal-hover">
              <div className="relative overflow-hidden rounded-2xl bg-[#0F172A]">
                <video
                  className="w-full aspect-video object-cover pointer-events-none select-none block"
                  src={impactVideo.src}
                  autoPlay
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  aria-hidden="true"
                />
              </div>

              {/* Clean Before / After Contrast Bar */}
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-black/[0.06] text-left">
                <div className="px-5 py-3.5 flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#E77A73] shrink-0" />
                  <p className="text-xs sm:text-sm text-[#757575] font-medium">
                    {impactVideo.captionLeft}
                  </p>
                </div>
                <div className="px-5 py-3.5 flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#4ADE80] shrink-0" />
                  <p className="text-xs sm:text-sm text-[#212529] font-semibold">
                    {impactVideo.captionRight}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="py-24 px-6 bg-[#FAF9F6] border-t border-black/[0.05]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12">
            <span className="font-mono text-xs uppercase tracking-widest text-[#9C8DD4] font-semibold">
              Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#212529] mt-2">
              Engineered for Business Impact
            </h2>
            <p className="text-[#757575] mt-2">
              Production-grade AI systems integrated directly into your revenue and operations stack.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {capabilities.map((item, idx) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl p-7 border border-black/[0.06] shadow-minimal hover:shadow-minimal-hover transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-11 h-11 rounded-xl bg-[#F1EEFB] flex items-center justify-center">
                      {CAPABILITY_ICONS[idx % CAPABILITY_ICONS.length]}
                    </div>
                    <span className="font-mono text-xs uppercase tracking-wider text-[#757575]">
                      {item.tag}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[#212529] mb-2.5">{item.name}</h3>
                  <p className="text-sm text-[#757575] leading-relaxed mb-6">
                    {item.description}
                  </p>
                </div>

                <ul className="space-y-2.5 pt-5 border-t border-black/[0.05]">
                  {item.deliverables.map((del) => (
                    <li key={del} className="flex items-start gap-2 text-sm text-[#212529]">
                      <CheckCircle2 className="w-4 h-4 text-[#9C8DD4] shrink-0 mt-0.5" />
                      <span>{del}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Deployment Process */}
      <section id="process" className="py-24 px-6 bg-[#F1F3F5] border-t border-black/[0.05]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12">
            <span className="font-mono text-xs uppercase tracking-widest text-[#9C8DD4] font-semibold">
              Deployment
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#212529] mt-2">
              From Audit to Production
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {process.map((p) => (
              <div
                key={p.step}
                className="bg-white rounded-2xl p-6 border border-black/[0.06] shadow-minimal"
              >
                <div className="font-mono text-xs font-bold text-[#9C8DD4] mb-3">
                  STEP {p.step}
                </div>
                <h3 className="text-lg font-bold text-[#212529] mb-2">{p.title}</h3>
                <p className="text-sm text-[#757575] leading-relaxed">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Proprietary Web Platforms (For Clients & Parents) */}
      <section id="platforms" className="py-24 px-6 bg-[#FAF9F6] border-t border-black/[0.05]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-3xl mb-12">
            <span className="font-mono text-xs uppercase tracking-widest text-[#9C8DD4] font-semibold">
              Proprietary Software
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#212529] mt-2">
              Production Platforms Built In-House
            </h2>
            <p className="text-[#757575] mt-2">
              Alongside client AI deployments, we engineer and operate our own full-stack educational platforms used daily in live cohorts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {platforms.map((app) => (
              <a
                key={app.id}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white rounded-2xl p-6 border border-black/[0.06] shadow-minimal hover:shadow-minimal-hover hover:-translate-y-1 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-10 h-10 rounded-xl bg-[#F1EEFB] flex items-center justify-center">
                      {APP_ICONS[app.iconName]}
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#757575] group-hover:text-[#7F6EC4] transition-colors" />
                  </div>

                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#9C8DD4] mb-1">
                    {app.category}
                  </div>
                  <h3 className="text-lg font-bold text-[#212529] mb-2 group-hover:text-[#7F6EC4] transition-colors">
                    {app.name}
                  </h3>
                  <p className="text-sm text-[#757575] leading-relaxed">
                    {app.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Leadership / Founder */}
      <section id="about" className="py-24 px-6 bg-[#F1F3F5] border-t border-black/[0.05]">
        <div className="max-w-5xl mx-auto">
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-black/[0.06] shadow-minimal grid grid-cols-1 md:grid-cols-[auto_1fr] gap-8 items-center">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#9C8DD4] to-[#7F6EC4] text-white text-2xl font-extrabold flex items-center justify-center shadow-purple-glow">
              {about.initials}
            </div>

            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#9C8DD4] font-semibold">
                Leadership
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#212529] mt-1">
                {about.name}
              </h2>
              <p className="text-sm font-medium text-[#7F6EC4] mb-3">{about.role}</p>
              <p className="text-[#757575] text-sm sm:text-base leading-relaxed mb-5 max-w-2xl">
                {about.bio}
              </p>

              <div className="flex flex-wrap gap-2 mb-5">
                {about.credentials.map((cred) => (
                  <span
                    key={cred}
                    className="px-3 py-1 rounded-lg bg-[#F1F3F5] text-xs font-mono text-[#212529]"
                  >
                    {cred}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                {about.socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target={s.url.startsWith('http') ? '_blank' : undefined}
                    rel={s.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="px-4 py-2 rounded-full bg-[#F1EEFB] hover:bg-[#E4DDF8] text-[#6E5EB8] text-xs font-semibold transition-colors"
                  >
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section id="contact" className="py-24 px-6 bg-[#FAF9F6] border-t border-black/[0.05]">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-[#212529] mb-3 tracking-tight">
            Deploy Agentic AI in Your Business
          </h2>
          <p className="text-[#757575] mb-8">
            Schedule a technical consultation for custom AI deployment, or inquire about our engineering cohorts.
          </p>
          <button
            onClick={openInquiry}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#9C8DD4] hover:bg-[#8A7BC7] text-white font-semibold shadow-purple-glow transition-all hover:-translate-y-0.5"
          >
            <Mail className="w-4 h-4" />
            <span>Start Project Inquiry</span>
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 bg-[#F1F3F5] border-t border-black/[0.06] text-sm text-[#757575]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>
            &copy; {new Date().getFullYear()} {brand.name}
          </span>
          <div className="flex items-center gap-6">
            <a href="#capabilities" className="hover:text-[#212529]">Capabilities</a>
            <a href="#process" className="hover:text-[#212529]">Process</a>
            <a href="#platforms" className="hover:text-[#212529]">Platforms</a>
            <a href="#about" className="hover:text-[#212529]">Leadership</a>
          </div>
        </div>
      </footer>

      <AgentWidget open={agentOpen} onToggle={setAgentOpen} openInquirySignal={inquirySignal} />
    </div>
  );
};
