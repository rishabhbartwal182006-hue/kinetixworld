export type WebAppItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  iconName: 'code' | 'clipboard' | 'pen' | 'book';
};

export type AIServiceItem = {
  id: string;
  name: string;
  tag: string;
  description: string;
  deliverables: string[];
};

export type ProcessStep = {
  step: string;
  title: string;
  description: string;
};

export const KINETIX_CONFIG = {
  brand: {
    name: 'KinetixWorld',
    email: 'hello@kinetixworld.xyz',
  },

  hero: {
    eyebrow: 'Agentic AI Engineering',
    headline: 'Autonomous AI Systems. Built for Scale.',
    subheadline:
      'We design and deploy production AI agents that qualify leads, execute workflows, and operate inside your website 24/7.',
    primaryCta: 'Schedule a Consultation',
    secondaryCta: 'View Live Platforms',
  },

  impactVideo: {
    src: '/agentic-impact.mp4',
    captionLeft: 'Before: Manual bottlenecks, delayed responses, lost pipeline.',
    captionRight: 'After: Sub-second autonomous execution across your stack.',
  },

  capabilities: [
    {
      id: 'conversion-agents',
      name: 'Website Conversion Agents',
      tag: 'Revenue',
      description:
        'Embedded directly into your web presence to answer complex buyer questions, qualify intent, and book meetings without human intervention.',
      deliverables: [
        'Grounded in your pricing, docs, and policies',
        'Real-time calendar & CRM synchronization',
        'Instant escalation to WhatsApp or email',
      ],
    },
    {
      id: 'workflow-automation',
      name: 'Operations & CRM Automation',
      tag: 'Execution',
      description:
        'Multi-step agentic pipelines that connect your forms, spreadsheets, invoicing, and internal APIs to eliminate repetitive manual work.',
      deliverables: [
        'Structured document & PDF extraction',
        'Automated client onboarding & reporting',
        'Deterministic guardrails & audit logging',
      ],
    },
    {
      id: 'knowledge-systems',
      name: 'Private Knowledge Systems',
      tag: 'Intelligence',
      description:
        'Custom retrieval-augmented systems built for teams and institutions requiring accurate, citation-backed answers over proprietary data.',
      deliverables: [
        'Zero-hallucination citation controls',
        'Role-based access & clean web interface',
        'Continuous evaluation & prompt tuning',
      ],
    },
  ] as AIServiceItem[],

  process: [
    {
      step: '01',
      title: 'Workflow Audit',
      description: 'Identify high-friction bottlenecks across your website and daily operations.',
    },
    {
      step: '02',
      title: 'System Architecture',
      description: 'Design agent logic, tool integrations, and strict response guardrails.',
    },
    {
      step: '03',
      title: 'Stack Integration',
      description: 'Deploy seamlessly into your live website, CRM, and messaging channels.',
    },
    {
      step: '04',
      title: 'Production Monitoring',
      description: 'Track conversion metrics and refine agent performance continuously.',
    },
  ] as ProcessStep[],

  platforms: [
    {
      id: 'online-coder',
      name: 'PyColab (Online Coder)',
      category: 'Browser IDE',
      description:
        'Zero-setup cloud coding environment engineered for live technical instruction and real-time debugging.',
      url: 'https://pycolab.onrender.com/',
      iconName: 'code',
    },
    {
      id: 'exam-platform',
      name: 'ExamOS Platform',
      category: 'Assessment Engine',
      description:
        'Structured coding and theory evaluation system providing transparent performance tracking for students and parents.',
      url: 'https://examos-platform.onrender.com/',
      iconName: 'clipboard',
    },
    {
      id: 'digital-board',
      name: 'Digital Board',
      category: 'Interactive Canvas',
      description:
        'Low-latency architectural whiteboard built for live system design walkthroughs and structured lectures.',
      url: 'https://blackboard-3.onrender.com/',
      iconName: 'pen',
    },
    {
      id: 'portfolio-site',
      name: 'Academic & Engineering Portfolio',
      category: 'Credentials',
      description:
        'Full archive of research systems, hackathon awards, and technical publications.',
      url: 'https://www.rishabhbartwal.cv/',
      iconName: 'book',
    },
  ] as WebAppItem[],

  about: {
    initials: 'RB',
    name: 'Rishabh Bartwal',
    role: 'Founder & Principal Engineer',
    bio: 'I architect autonomous Agentic AI systems for businesses and lead technical cohorts powered by proprietary web platforms built in-house.',
    credentials: [
      'Agentic AI Architecture',
      'Full-Stack Systems',
      'Workflow Automation',
      'Technical Mentorship',
    ],
    socials: [
      { label: 'Portfolio (rishabhbartwal.cv)', url: 'https://www.rishabhbartwal.cv/' },
      { label: 'hello@kinetixworld.xyz', url: 'mailto:hello@kinetixworld.xyz' },
      { label: 'GitHub', url: 'https://github.com/rishabhbartwal182006-hue' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/rishabh-bartwal-812423381' },
    ],
  },
};
