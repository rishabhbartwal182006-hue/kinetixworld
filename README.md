# KinetixWorld (`kinetixworld.xyz`)

Clean **Landing Page** and **User Dashboard** built with React, Vite, and Tailwind CSS, ready for **Vercel** deployment.

## Local Development

```bash
npm install
npm run dev
```

## Customize Your Tools, Bio & Agentic AI

Edit [`src/data/kinetixConfig.ts`](src/data/kinetixConfig.ts) to update:
- **Class Tools:** `Online Coder`, `Exam Platform`, `Digital Board`, `Class Resources`
- **Agentic AI Offerings:** Services, descriptions, and contact links
- **About Me:** Name, role, bio, skills, and social/email links

## Deploy to Vercel

1. Push the `kinetixworld` folder to GitHub (or import directly via Vercel CLI / Vercel Dashboard).
2. Vercel auto-detects **Vite** (`npm run build` -> `dist`).
3. `vercel.json` is included so `/dashboard` routes cleanly on refresh.
4. Add `kinetixworld.xyz` in Vercel **Project Settings → Domains**.
