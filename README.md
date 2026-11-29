# Vazhikaatti | Wayfinder (வழிகாட்டி)

**Your Rights. Your Government. Your Guide.**

*Vazhikaatti* is Tamil for "the one who shows the way"; *Wayfinder* is the same idea in English.

A voice-first citizen companion for Indian government services. Speak in your own language and it will:
- find the right certificate, scheme or service;
- explain the exact process;
- check which schemes you are eligible for;
- prepare the application;
- warn you about scams;
- remind you of the next step.

Built for **India Runs on Voice**, a Scaler × Wispr Flow hackathon (Round 2 prototype).

## Run it

```bash
docker compose up
```

Open http://localhost:3000. The app starts and works **without any keys**.

**Without Docker** (Node 22+):

```bash
npm ci
npm run build   # builds the shell + 19 microfrontends, about a minute
npm start
```

**Optional keys** go in `.env` (copy `.env.example`):

| Variable | What it adds | Without it |
|---|---|---|
| `WISPR_API_KEY` | **Wispr Flow** speech-to-text for the voice assistant | The browser's own speech recognition (Chrome / Edge) |
| `ANTHROPIC_API_KEY` | Understanding free speech the rules can't settle | Rule-based understanding in all 23 languages, from each language's own words |

## Speech-to-text with Wispr Flow

When `WISPR_API_KEY` is set:
1. The voice assistant records each answer.
2. It stops on its own when you pause, or when you tap the mic again.
3. The browser converts the recording to 16 kHz mono WAV and sends it to `POST /api/transcribe`.
4. The server forwards it to [Wispr Flow's transcription API](https://api-docs.wisprflow.ai).

The key never reaches the browser. The current language is sent as a hint for languages that have a two-letter code; Wispr auto-detects the others.

**Fallback:** if Wispr Flow is unreachable or the key is wrong, the assistant switches to the browser recogniser and keeps going. The badge above the conversation shows which engine is in use ("Wispr Flow" or "Browser speech"), and the admin portal shows it too.

## What it does

**Voice assistant** (`/voice`), the core flow, end to end:
1. Speak in your language.
2. It asks who it is for, what has happened so far, and the service's own questions; yes/no works in any language (*hã/ନା*, *aamaa/illa*, *haan/nahi*).
3. It reads your answers back and asks if they are right.
4. It goes through every document, one by one: do you have it? It tells you which are missing.
5. It explains aloud where to go, the fee, the time, every step and your next step.
6. Get a pre-filled application form to print. It becomes a task with a reminder.

**Everything else:**
- **Schemes for you:** an explainable eligibility engine (16 central schemes) that says *why* you qualify and what it still needs to know.
- **Topics:** Certificates, Farmers, Health, Education, Jobs, Land & property, Business, Legal help. Each has guides with official links, plus a tool:
  - land "before you pay any advance" checklist;
  - job-offer scam check;
  - "which registrations do I need?";
  - legal "what happened?" triage.
- **Complaints:** writes a polite, complete complaint letter for CPGRAMS or the department.
- **Fraud protection:** checks whether a website is official, lists common scams, and lets you report a scam (works offline: queued and sent later).
- **My tasks, My documents, Reminders, Insights:** your own data, kept on your phone.
- **Emergency & helplines** (112, 1930, 181, 1098, 14567, 15100…): works with no internet.
- **Accessibility:** 23 languages, senior mode (bigger text, slower speech), high contrast, large text, reduced motion, dark mode, RTL for Urdu, Kashmiri and Sindhi.

## Architecture

An **Nx monorepo** of **Angular 22** microfrontends using **Module Federation (Native Federation)**:

```
apps/shell          host: SSR, PWA, navigation, settings, emergency mode
apps/mfe-*          19 microfrontends, each built and versioned on its own, loaded at runtime
libs/core           conversation engine, multilingual NLU, 23 languages, eligibility rules, domain registry
libs/ui             design system: tokens, theme engine, components
libs/voice          speech in/out (Wispr Flow or browser) + speech synthesis
libs/state          NgRx Signal Stores shared by all apps (session, citizen data, offline outbox)
server/             Node: API (/api/*), SSR, microfrontend hosting (/mfe/*), compression, security headers
```

**Angular features used:**
- Standalone components, Signals, zoneless change detection, built-in control flow.
- NgRx Signal Store, RxJS, typed reactive forms.
- Angular CDK and Material.
- SSR with hybrid render modes.
- Service worker with Background Sync and offline mode.

**Docs:**
- [docs/FRONTEND_ARCHITECTURE.md](docs/FRONTEND_ARCHITECTURE.md): Angular architecture, the Nx structure, federation setup, microfrontend boundaries, state, design system, routing, authentication, build and deploy, CI/CD, performance and accessibility.
- [docs/BLUEPRINT.md](docs/BLUEPRINT.md): the national-scale vision, AI/RAG/knowledge-graph design, security, roadmap, costs and rollout.

## Tests

```bash
npm test
```

The tests cover:
- whole conversations run headless: a Tamil birth certificate, Odia yes/no, Hindi PM-KISAN, a low-confidence read-back, a language switch, sensitive fields, eligibility and voice commands;
- all 10 services, start to finish, in all 23 languages;
- the eligibility engine;
- the knowledge data contract;
- scam-report and transcription API validation.

## Safety and privacy

- **No secrets in the repository.** Keys live only in a local `.env`, which git ignores.
- **Your data stays on your phone.** Profile, tasks, documents list and insights are stored on the device. Consent switches control what is remembered, and you can delete everything from the Sign in page.
- **Never asked by voice:** Aadhaar numbers, OTPs or bank details. Those fields stay blank on the form, to be filled by hand.
- **Third parties:** audio goes to Wispr Flow only when `WISPR_API_KEY` is set. Text goes to the AI layer only when `ANTHROPIC_API_KEY` is set.
- **Server protections:**
  - strict Content-Security-Policy, with no inline scripts except Angular's own, allowed by hash;
  - request size limits, input validation and rate limits on the APIs;
  - path-traversal protection.
- **Scheme details are sample data.** Rules, fees and offices change and differ by state. Every guide links to its official source; verify before acting.

## Known limits

- **Browser speech:** recognition and voices come from the browser unless Wispr Flow is configured. Chrome and Edge cover many Indian languages, but not all 22.
- **Languages:** the assistant, menus and service details are written in all 23 languages. 20 of them were translated with AI and checked automatically (complete, right script, numbers unchanged, every spoken phrase understood); native speakers have not reviewed them, and Santali, Bodo, Dogri, Kashmiri, Manipuri and Sindhi need it most. The detailed guides in the topic sections are still in English.
- **Voices:** Microsoft Edge has natural voices for 11 of the languages. Others are read by a related voice (Odia and Punjabi by a Hindi voice, Assamese by Bengali). Other browsers may lack voices; the app says so and offers Edge.
- **Local sign-in only.** Phone OTP and DigiLocker need keys.
