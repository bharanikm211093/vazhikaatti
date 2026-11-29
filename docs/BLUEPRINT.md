# Vazhikaatti | Wayfinder — National Blueprint

**வழிகாட்டி · "The one who shows the way"**
*Your Rights. Your Government. Your Guide.*

> **Read this first.** This is the **target design** for a national-scale citizen companion. It is not what the Round 2 prototype in this repository runs.
>
> The prototype in this repository already uses the target frontend stack: an Nx monorepo of Angular 22 microfrontends with Native Federation, SSR and a PWA (see docs/FRONTEND_ARCHITECTURE.md), with Wispr Flow for speech-to-text when a key is set. The backend is still a small Node server; the FastAPI, Kubernetes and AI-platform sections below describe how it grows into a platform covering every service in every state. Section 33 (MVP) and Section 32 (Roadmap) show the path.
>
> Numbers marked **≈** are planning estimates and need checking against official sources before anyone relies on them.

---

## Contents

**Part A · Why**
1. Executive vision
2. Product vision
3. Mission statement
4. Citizen problem analysis
5. User personas

**Part B · What**
6. Service taxonomy
7. Government domain map
8. National scheme framework

**Part C · Experience**
9. Citizen experience architecture
10. Design system
11. UX architecture
12. Information architecture
13. Voice experience design
14. Conversation design
15. Citizen journey maps
16. Wireframes
17. Screen specifications

**Part D · Intelligence**
18. Knowledge architecture
19. AI architecture
20. RAG architecture
21. Knowledge graph design

**Part E · Engineering**
22. Angular architecture
23. Microfrontend architecture
24. FastAPI architecture
25. Event-driven architecture
26. API design
27. Database design
28. Security design
29. Fraud detection framework
30. Accessibility framework
31. Multilingual framework

**Part F · Delivery**
32. Implementation roadmap
33. MVP definition
34. Infrastructure design
35. Cost estimates
36. Risk analysis
37. Governance model
38. Adoption strategy
39. Public sector rollout strategy
40. Investor-ready vision

**Appendix**
- A. How the prototype maps to this blueprint
- B. Microservice catalogue

---

# Part A · Why

## 1. Executive vision

India runs thousands of central and state schemes and hundreds of citizen services. The people who need them most often can't use the channels built for them: English or formal-language portals, multi-page forms, and offices that are far away.

Today the gap is filled by brokers and agents, who charge fees, give wrong advice, and sometimes commit fraud.

**Vazhikaatti | Wayfinder** replaces the middleman with a patient, trustworthy voice:
- in the citizen's own language and dialect;
- on any phone;
- one that explains, checks eligibility, prepares the application, warns about scams, and stays with the citizen until the task is complete.

**North-star metric:** *tasks completed without a middleman.* That means a certificate issued, a benefit received, or a grievance resolved, where the citizen got there with Wayfinder's guidance alone.

## 2. Product vision

A citizen should be able to say, in any Indian language:

> "என் அப்பாவுக்கு 65 வயசு, ஓய்வூதியம் வேணும்" *(My father is 65 and needs a pension)*

and within minutes know:
- **whether** they are eligible;
- **what** to carry;
- **where** to go, **what it costs** and **how long it takes**;
- **what to do** if it is rejected;

and leave with a **pre-filled application**, a **document checklist** and a **reminder** for the next step.

The citizen moves through nine verbs:

| Verb | What Wayfinder does |
|---|---|
| **Ask** | Free speech in 22 languages and dialects, mixed language allowed |
| **Learn** | Plain-language explanation of rights, rules and process |
| **Understand** | Personal advice ("you are past 21 days, so a late fee applies") |
| **Apply** | Pre-filled form; hand-off to the official portal or office |
| **Verify** | Check documents, the official fee, office and portal authenticity |
| **Track** | Application status from official systems where APIs exist; reminders otherwise |
| **Escalate** | Grievance on CPGRAMS or state systems, with a drafted complaint |
| **Appeal** | Appeal routes, time limits and drafted appeal text |
| **Complete** | Confirms the outcome and suggests related entitlements |

## 3. Mission statement

> Every Indian citizen can understand, access, apply for, verify, track, appeal and complete any government service or scheme, in their own language, by speaking, without depending on a middleman.

**Guiding principle:** it should feel like *one human helping another*, not a machine answering questions.

## 4. Citizen problem analysis

| Barrier | How it shows up | Root cause | What Wayfinder does |
|---|---|---|---|
| **Awareness** | Eligible families never apply | Schemes are spread across ministries, states and portals | Proactive eligibility discovery from a short spoken profile |
| **Language** | Forms in English or formal Hindi | Portals are rarely in the dialect people speak | Voice in 22 languages; dialect-aware understanding |
| **Literacy** | Can't read instructions or fill forms | Text-first design | Voice-first; icons; read-aloud; pre-filled forms |
| **Process complexity** | Repeated office visits, rejections | Documents and steps differ by state and case | Personalised, state-specific checklist and steps |
| **Middlemen and fraud** | Overcharging, fake certificates, fake portals | Information asymmetry | Official fee and portal shown every time; scam alerts |
| **Stuck applications** | No status, no escalation path | Opaque back-office | Tracking, reminders, drafted grievance and appeal |
| **Digital access** | Shared or basic phones, weak networks | Device and data poverty | Lightweight PWA, offline checklist, IVR and WhatsApp channels later |

**Scale (≈, to verify):**
- about 65% of Indians live in rural areas;
- PM-KISAN alone enrols around 10 crore farmer families;
- India records around 2.5 crore births a year;
- over 10 crore people are aged 60 or more.

## 5. User personas

| Persona | Context | Needs | Design implications |
|---|---|---|---|
| **Murugan, 68**, retired farm worker, Thanjavur (Tamil) | Feature phone plus son's smartphone; can't read small text | Old-age pension, Ayushman card | Senior mode: slow speech, large text, repeat on request |
| **Lakshmi, 27**, new mother, Madurai (Tamil) | Gave birth at home; first-time applicant | Birth certificate inside 21 days | Deadline-aware advice; home-birth path; reminders |
| **Ramesh, 45**, small farmer, Bihar (Bhojpuri/Hindi) | Payments stopped; was told "eKYC" without explanation | PM-KISAN eKYC and land seeding | Dialect understanding; explain jargon simply |
| **Ananya, 19**, first-generation student, Odisha (Odia) | College admission; caste certificate needed | Scholarship, caste certificate | Student mode; deadline calendar; scholarship-scam warnings |
| **Farida, 36**, tailoring business, Hyderabad (Urdu/Telugu) | Wants to formalise the business | Udyam, MUDRA loan, trade licence | Business mode; loan-scam warnings |
| **Joseph, 52**, buying land, Kerala (Malayalam) | Worried about fraud | EC, title and mutation checks | Land intelligence; verification checklist |
| **Asha worker / VLE / CSC operator** | Helps 50+ families | Fast, correct guidance for many people | Assisted mode: multiple citizen profiles with consent |

---

# Part B · What

## 6. Service taxonomy

The taxonomy has three levels: **Domain → Service family → Service variant**. A variant is specific to a state or case, for example "Birth certificate › Late registration after 1 year › Tamil Nadu".

```mermaid
mindmap
  root((Citizen services))
    Identity
      Aadhaar
      PAN
      Passport
      Voter ID
    Certificates
      Birth
      Death
      Community or caste
      Income
      Residence or nativity
      Marriage
      Legal heir
    Land and property
      Registration
      Patta or Chitta
      FMB or survey
      Encumbrance certificate
      Mutation
      Layout and building approval
    Transport
      Learner licence
      Driving licence
      Vehicle registration
      Fitness and permits
    Education
      Admissions
      Scholarships
      Exams
      University services
    Employment
      Government jobs
      Skilling
      Apprenticeships
    Health
      Ayushman Bharat
      State health schemes
      Medical certificates
    Agriculture
      PM-KISAN
      Crop insurance
      Subsidies and equipment
      Irrigation
    Business
      GST
      Udyam MSME
      FSSAI
      Trade licence
      Startup programmes
    Social welfare
      Women and child
      Senior citizens
      Disability
      Minority and tribal
    Legal
      FIR guidance
      Cyber crime
      Consumer court
      Property and labour disputes
    Citizen rights
      RTI
      Public grievance
      Appeals and escalation
```

Every service node carries the same **Service Card** contract (Section 18). That is what lets one conversation engine serve all of them. The prototype's `services.json` is a small version of this contract.

## 7. Government domain map

```mermaid
flowchart TB
  subgraph Central["Central government"]
    MeitY["MeitY: Aadhaar UIDAI, DigiLocker, UMANG, Bhashini"]
    MoRTH["MoRTH: Parivahan, Sarathi, Vahan"]
    MoA["Agriculture: PM-KISAN, PMFBY"]
    NHA["NHA: Ayushman Bharat PM-JAY"]
    MoE["Education: National Scholarship Portal"]
    MSME["MSME: Udyam"]
    CBIC["Finance: GST, PAN"]
    MHA["Home: cybercrime.gov.in, Census and CRS"]
    DARPG["DARPG: CPGRAMS grievances"]
    DoPT["DoPT: RTI Online"]
  end
  subgraph State["State and UT governments"]
    Rev["Revenue: certificates, land records"]
    Trans["State transport: RTOs"]
    SW["Social welfare: pensions"]
    Food["Food and civil supplies: ration cards"]
    StatePortal["State e-district and e-sevai portals"]
  end
  subgraph Local["Local governance"]
    Pan["Gram panchayat and VAO"]
    ULB["Municipality and corporation"]
    Taluk["Taluk and tahsil office"]
    Dist["District collectorate"]
  end
  Citizen((Citizen)) --> Wayfinder["Vazhikaatti | Wayfinder"]
  Wayfinder --> Central & State & Local
```

**The rule:** Wayfinder **guides and prepares**; the government system of record **decides**. Wayfinder never claims to issue a certificate or approve a benefit.

## 8. National scheme framework

**Scheme schema.** Every central, state and district scheme is stored as one versioned record:

| Field | Example (old-age pension, Tamil Nadu) |
|---|---|
| `id`, `name{lang}` | `tn_ignoaps`, names in 22 languages |
| `level`, `state`, `department` | state · TN · Revenue / Social Security |
| `category`, `citizen_types[]` | social welfare · senior citizen |
| `eligibility` | Rules DSL (below) |
| `benefits` | Monthly amount ≈, mode (DBT) |
| `documents[]` | Aadhaar, age proof, income certificate, bank passbook |
| `application` | Channel (portal, e-sevai centre, office), steps |
| `fee`, `timeline_days` | Free · ≈ 30–60 days |
| `renewal`, `life_certificate` | Annual life certificate, if applicable |
| `rejection_reasons[]` | Age proof mismatch; income above limit |
| `appeal`, `escalation` | Tahsildar → RDO → CPGRAMS or state grievance portal |
| `fraud_warnings[]` | "There is no fee. Never pay an agent." |
| `success_tips[]` | "Carry the original and one photocopy" |
| `official_sources[]` | Portal URL, government order number, `last_verified` date |

**Eligibility rules DSL.** Rules are declarative and explainable, so the system can always say *why*:

```yaml
all:
  - fact: age
    gte: 60
  - fact: bpl_or_income_annual
    lte: 200000          # ≈ example threshold, state-specific
  - not:
      fact: receives_central_pension
explain:
  en: "You qualify because you are {age} and your family income is below the limit."
```

**Recommendation engine** (Section 19):
1. A citizen profile is built from a few spoken answers.
2. The rules engine produces a list of matched, partially matched and missing facts.
3. Results are ranked by benefit value × likelihood × urgency (deadlines).
4. The top 3 are suggested, each with the reason it matched.

---

# Part C · Experience

## 9. Citizen experience architecture

```mermaid
flowchart LR
  subgraph Channels
    App["PWA (Android-first)"]
    IVR["IVR or missed call (phase 3)"]
    WA["WhatsApp (phase 3)"]
    CSC["Assisted mode at CSC, Asha, VLE"]
  end
  Channels --> Conv["Conversation layer: voice in, voice out"]
  Conv --> Intent["Understand: language, intent, slots"]
  Intent --> Journey["Journey engine: ask → explain → prepare → track"]
  Journey --> Know["Knowledge: service cards, schemes, rules"]
  Journey --> Act["Actions: forms, checklists, reminders, grievances"]
  Journey --> Trust["Trust layer: official fee and portal, scam checks"]
```

Every journey has the same five stages, so citizens learn the pattern once:

1. **Hear** the need.
2. **Ask** only the missing facts, one at a time.
3. **Explain** with a personal tip.
4. **Prepare** the form and checklist.
5. **Follow up** with reminders, tracking and escalation.

## 10. Design system

The prototype's `libs/ui` implements this system.

**Principles:** Voice first · Mobile first · Accessibility first · Trust first · Simplicity first · Citizen first.

**Colour tokens** (light / dark; all text pairs at least 4.5:1):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--brand` | `#0f766e` teal | `#2dd4bf` | Primary actions, links, progress |
| `--brand-strong` | `#115e59` | `#5eead4` | Pressed state, emphasis text |
| `--brand-soft` | `#effaf8` | `#0f2623` | Tiles, selected states |
| `--listen` | `#f59e0b` amber | `#fbbf24` | Microphone is listening (never used for anything else) |
| `--danger` | `#b91c1c` | `#f87171` | Fraud alerts, errors |
| `--ok` | `#15803d` | `#4ade80` | Eligible, done |
| `--bg` / `--surface` | `#fafaf9` / `#ffffff` | `#0c0f0e` / `#141917` | Backgrounds |

Teal means **trust and guidance**, amber means **"I'm listening"**, and red is **only** for scams and errors. Colour is never the only signal; every state also has an icon and text.

**Typography.** Fonts are self-hosted under the SIL Open Font License:
- Plus Jakarta Sans for Latin;
- Noto Sans for each Indic script (Tamil, Devanagari, Bengali, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Odia, Ol Chiki, Meetei Mayek, Arabic/Nastaliq for Urdu, Kashmiri and Sindhi).

| Step | Size / line height | Use |
|---|---|---|
| xs | 12 / 1.4 | Labels, captions |
| s | 13 / 1.45 | Secondary text |
| base | 15 / 1.55 | Body text |
| l | 16 / 1.5 | Card titles |
| xl | 24 / 1.2 | Screen greeting |

Senior mode scales the whole set by 1.25×. Indic scripts get +1px and line height 1.65, because stacked vowel signs need room.

**Icons:** a single outline family on a 24px grid with 2px round strokes. Every icon sits beside a text label, and there are no emoji.

**Motion:**
- 150–250 ms ease-out;
- the orb *breathes* when idle, *ripples* while speaking and *pulses amber* while listening;
- `prefers-reduced-motion` turns animation off.

**Core components:** voice orb · composer (text and mic) · quick-reply chips (yes/no in colour and word) · service tile · answer card (facts, checklist, steps timeline, next step, source line) · form paper · bottom sheet · progress bar · banner (offline, reminder, scam alert) · segmented control · switch.

**Voice patterns:**
- *confirm before acting*;
- *read back on low confidence*;
- *offer 2–3 choices, never more*;
- *always say what happens next*.

## 11. UX architecture

- **One primary screen.** The conversation *is* the app. Everything else (wallet, tracking, alerts) opens as a sheet over it, so a citizen is never lost in navigation.
- **Bottom navigation (phase 2):** at most 4 items: *Home (talk) · My tasks · Documents · Alerts*.
- **Modes** (Senior, Farmer, Student, Business) are lenses, not separate apps. They change the defaults: speech speed, text size, which services are suggested, and tone.
- **Assisted mode:** a CSC operator or Asha worker can switch between citizen profiles. Each switch needs the citizen's spoken consent and is logged.

## 12. Information architecture

```mermaid
flowchart TB
  Home["Home: talk or pick a service"] --> Conv["Conversation"]
  Conv --> Card["Answer card"]
  Card --> Form["Application draft"]
  Card --> Check["Document checklist"]
  Conv --> Elig["Eligibility results"]
  Home --> Tasks["My tasks and tracking"]
  Tasks --> Griev["Grievance and appeal"]
  Home --> Wallet["Document wallet (DigiLocker links)"]
  Home --> Alerts["Alerts: reminders and scam warnings"]
  Home --> Settings["Settings: language, voice, speed, mode, privacy"]
```

## 13. Voice experience design

**Listening (speech in):**
- Streaming speech recognition with automatic language identification across 22 languages and code-mixing (Tanglish, Hinglish).
- Accent and dialect adaptation for Bhojpuri, Awadhi, Kongu Tamil, Dakhini and others.
- Barge-in: the citizen can interrupt at any time.
- Noise robustness, with a noisy-room prompt: *"It's a little noisy. Can you say that again, closer to the phone?"*

**Speaking (speech out):**
- Natural neural voices for each language, warm and unhurried.
- Speeds: Slow 0.8× (senior default), Normal and Fast.
- Speaks in short chunks with pauses at sentence ends.
- Spoken output stays short: the tip and the next step. Lists such as documents stay on screen, with a *Read aloud* button.

**Literacy-aware:**
- No jargon without explanation ("eKYC means confirming your identity with your Aadhaar").
- Numbers are said as people say them ("two hundred rupees", not "INR 200").

**Emotion-aware:**
- Detects frustration (repeated "no", raised voice, "nothing works") and responds by slowing down, reassuring, and offering a human helpline or CSC.

**Elder-friendly:**
- Repeats on request ("repeat", "फिर से", "மறுபடியும்").
- Always confirms before moving on.
- Never times out silently.

**Current providers:**
- *Prototype:* Wispr Flow speech-to-text when a key is set (server-side key, 16 kHz WAV), otherwise the browser Web Speech API; browser speech synthesis for output.
- *National:* Bhashini (MeitY) ASR, TTS and translation as the default, with commercial Indic speech providers as fallback (Section 36).

## 14. Conversation design

**Tone:** warm, respectful, encouraging, never bureaucratic. Address people the way their language does: *nīṅkaḷ* in Tamil, *āp* in Hindi.

| Don't | Do |
|---|---|
| "Select state." | "Sure, I can help with that. Which state are you applying from? The steps differ a little by state, and I'll guide you through all of it. Don't worry, we'll do this together." |
| "Invalid input." | "Sorry, I didn't catch that. Did you mean *Madurai*?" |
| "Document list: …" (read aloud) | "You'll need four documents. I've put them on your screen. Tap any you already have." |
| "Application rejected." | "This can be fixed. The usual reason is an age-proof mismatch. Here's what to do next." |

**Turn rules:**
1. Ask **one** thing at a time.
2. Never re-ask what the citizen already said. Fill it from their first sentence ("born at home last month" answers *place* and *date*).
3. Read back whenever recognition confidence is below 0.6.
4. Accept yes/no in **any** language, whatever language is selected: *hã / na* (Odia), *aamaa / illa* (Tamil), *haan / nahi* (Hindi).
5. **Never** ask for Aadhaar numbers, OTPs, PINs or bank details by voice. Those fields stay blank for the citizen to fill by hand.
6. End every turn with what happens next.

**Repair strategies:**
- *Silence:* "I'm listening…", then large buttons.
- *Two misunderstandings:* offer choices.
- *Three:* offer a human helpline or the nearest CSC.

## 15. Citizen journey maps

**Lakshmi: birth certificate after a home birth.**

```mermaid
journey
  title Birth certificate, home birth (Tamil)
  section Today, without Wayfinder
    Hears she needs a certificate: 2: Lakshmi
    Visits the wrong office: 1: Lakshmi
    Pays an agent for fast service: 1: Lakshmi, Agent
    Misses the 21-day window, pays a late fee: 1: Lakshmi
  section With Wayfinder
    Speaks her need in Tamil: 5: Lakshmi
    Answers 4 short questions: 4: Lakshmi
    Gets office, fee, documents and deadline tip: 5: Lakshmi
    Downloads the pre-filled form: 5: Lakshmi
    Gets a reminder 3 days before the deadline: 5: Lakshmi
```

**Ramesh: PM-KISAN payment stopped.** "Money stopped" → Wayfinder checks the likely causes (eKYC, land seeding, Aadhaar–bank link) → explains eKYC in Bhojpuri-flavoured Hindi → points to the official portal and CSC → reminds him after 7 days → if still stuck, drafts a grievance.

## 16. Wireframes

**Home (phone, 375 px)**

```
┌──────────────────────────────────┐
│ ◉ Vazhikaatti      [🌐 தமிழ்] [⚙] │
│   Wayfinder                       │
│                                   │
│              ( ◯ )   ← voice orb │
│          வணக்கம்!                 │
│   இன்று உங்களுக்கு என்ன உதவி?     │
│  YOUR RIGHTS. YOUR GOVT. YOUR GUIDE│
│                                   │
│  Choose a service                 │
│  ┌──────────┐ ┌──────────┐        │
│  │ ☺ Birth  │ │ ✿ Death  │        │
│  ├──────────┤ ├──────────┤        │
│  │ ₹ Income │ │ ▣ Caste  │        │
│  └──────────┘ └──────────┘  …     │
│ ──────────────────────────────── │
│ [ Or type here…            ] (🎤) │
└──────────────────────────────────┘
```

**Answer card**

```
┌──────────────────────────────────┐
│ Birth certificate · Madurai       │
│ ⚠ Tip: under 21 days, it's free   │
│ 📍 Where   Municipal office        │
│ ₹  Fee     Free (late fee after 21d)│
│ ⏱  Time    ≈ 7 days               │
│ ☐ Hospital/VAO letter  ☑ Aadhaar  │
│ 1 → 2 → 3 → 4   steps timeline    │
│ Next: visit within 14 days        │
│ [🔊 Read aloud] [↗ Share]         │
│ Source: crsorgi.gov.in · checked  │
└──────────────────────────────────┘
```

**Fraud alert banner**

```
┌──────────────────────────────────┐
│ ⛔ This website is not official.  │
│ The official portal is ________.  │
│ Never pay for a free service.     │
│ [Report] [Go to official site]    │
└──────────────────────────────────┘
```

## 17. Screen specifications

| Screen | UX goal | Main components | Accessibility notes |
|---|---|---|---|
| **Home** | Start talking in under 3 seconds | Orb, greeting, tagline, service grid, composer | Orb has a label; grid is keyboard-reachable; touch targets at least 44 px |
| **Voice assistant** | Natural turn-taking | Transcript, interim text, wave, chips, progress | `aria-live="polite"`; captions for everything spoken |
| **Citizen dashboard** | See all tasks and their status | Task cards, next-step chips | Status shown by word and icon, not only colour |
| **Scheme discovery** | "What else can I get?" | 3 questions → ranked matches with reasons | Reasons spoken and shown |
| **Eligibility check** | Clear yes / no / maybe with why | Fact list (met / missing) | No unexplained rejection |
| **Service search** | Find by voice or category | Search, categories, recents | Works without typing |
| **Application wizard** | Pre-filled, editable, printable | Form paper, numbered fields, edit by voice | Sensitive fields locked; print styles |
| **Tracking** | Know status and next action | Timeline, reminder | Reminder works offline |
| **Document wallet** | Know what you have | DigiLocker links, checklist ticks | No document storage without consent |
| **Land services** | Safe property decisions | EC, patta and mutation checklist, red flags | Plain-language risk explanations |
| **Grievance centre** | Escalate without fear | Drafted complaint, CPGRAMS hand-off, tracking | Read back before submit |
| **Legal help** | Know rights and next step | FIR and cyber-crime guidance, legal-aid (NALSA) contacts | Not legal advice; points to official aid |
| **Fraud alert centre** | Avoid scams | Alerts, fake-portal checker, report | High contrast; red reserved for this |
| **Senior mode** | Slow, big, patient | 1.25× text, 0.8× speech, confirm every step | Default for users 60+ (by consent) |
| **Farmer mode** | Agriculture first | PM-KISAN, PMFBY, subsidies, mandi links | Dialect vocabulary |
| **Student mode** | Deadlines and scholarships | Calendar, NSP, exam alerts | Scholarship-scam warnings |
| **Business mode** | Formalise and grow | Udyam, GST, FSSAI, MUDRA | Loan-scam warnings |

---

# Part D · Intelligence

## 18. Knowledge architecture

**Unit of knowledge: the Service Card** (prototype: `libs/assets/public/data/services.json`):

```
ServiceCard {
  id, version, state?, district?, names{lang}, keywords{lang}[]
  questions[]            // slots to collect, with types: yesno | choice | text | date | number
  office, fee, time      // per state, multilingual
  documents[], steps[], nextStep
  dateRules[], tips[]    // personal advice, e.g. the late-fee rule
  form { fields[], sensitive[] }
  fraud_warnings[], rejection_reasons[], appeal, escalation
  official_sources[] { url, go_number, last_verified, verified_by }
}
```

**Knowledge sources and integration:**

| Source | What it gives | How it is integrated |
|---|---|---|
| **myScheme** (myscheme.gov.in) | Central and state scheme catalogue | Scheduled ingestion → normalise to the scheme schema → human review |
| **data.gov.in (OGD)** | Open datasets (offices, districts) | API ingestion |
| **Ministry and state portals** | Rules, government orders, fees | Crawl plus document AI → diff alerts to editors |
| **CRS, Parivahan, PM-KISAN, PM-JAY, NSP** | Process and status | Official APIs or API Setu where available; otherwise deep links |
| **CPGRAMS and state grievance portals** | Grievance filing and tracking | Hand-off with a drafted complaint; API integration in phase 4 |
| **Land records (DILRMP and state systems)** | EC, patta, mutation | Guided verification; a lookup only with the citizen's own credentials, done by the citizen |
| **DigiLocker** | Issued documents | Citizen-consented pull (OAuth); no copies by default |

**Freshness:** every card shows *last verified*. Cards older than 90 days are flagged, and rule changes go through a two-person review (Section 37).

## 19. AI architecture

```mermaid
flowchart TB
  subgraph Voice["Voice AI layer"]
    ASR["Streaming ASR + language ID (Bhashini / fallback)"]
    TTS["Neural TTS per language"]
  end
  subgraph Understand["NLU layer"]
    Rules["Deterministic rules: yes/no, numbers, dates, commands"]
    LLM["LLM: intent, slots, mixed language (structured output)"]
  end
  subgraph Agent["Agentic layer"]
    Planner["Journey planner (state machine + LLM for gaps)"]
    Tools["Tools: eligibility, form filler, tracker, grievance drafter, fraud checker"]
  end
  subgraph Know["Knowledge layer"]
    RAG["RAG over official documents"]
    KG["Knowledge graph: schemes, rules, offices"]
    Rec["Recommendation engine"]
  end
  Mem["Citizen memory (consented profile)"]
  Fraud["Fraud detection engine"]
  Trans["Translation engine"]
  ASR --> Rules --> LLM --> Planner
  Planner --> Tools --> KG & RAG & Rec
  Planner --> Trans --> TTS
  Planner <--> Mem
  Tools --> Fraud
```

**Design rules:**
1. **Rules first, LLM second.** Deterministic parsing handles most turns cheaply and predictably. The LLM handles only what the rules can't settle. The prototype already works this way (`nlu.js` → `server/ai.js`).
2. **Structured output only.** The LLM returns typed JSON (intent, slot, yes/no, date), never free text that goes straight to the citizen. Facts come from the knowledge base, not from the model.
3. **Grounded answers.** Every fact shown carries a source ID. If there is no source, Wayfinder says "I'm not sure" and gives the official helpline.
4. **Human in the loop** for rule changes, new schemes and fraud-pattern updates.
5. **Model-agnostic gateway.** An LLM or speech provider can be swapped without touching journeys (Section 36).

**Engines:**

| Engine | Responsibility |
|---|---|
| **LLM layer** | Intent and slot extraction, mixed-language understanding, translation of UI text, summarising government orders for editors |
| **Agentic layer** | Plans a multi-step journey, calls tools, keeps state; bounded by allow-listed tools; no submissions without the citizen's confirmation |
| **Recommendation** | Rules-engine matches × benefit × urgency; explains each match |
| **Fraud detection** | Section 29 |
| **Translation** | Bhashini NMT plus a glossary of official terms per language; cached |
| **Citizen memory** | Consented profile facts (state, age band, occupation), never raw audio; user can view and delete |
| **Workflow** | Durable journeys: reminders, follow-ups, escalation timers |
| **Document intelligence** | OCR of a photographed document to check the type and name match (on device where possible) |

## 20. RAG architecture

```mermaid
sequenceDiagram
  participant C as Citizen
  participant J as Journey engine
  participant R as Retriever
  participant K as Knowledge graph
  participant V as Vector index
  participant L as LLM
  C->>J: "Why was my pension rejected?"
  J->>K: Filter by scheme, state and version
  K-->>J: Candidate service card and rule IDs
  J->>R: Query plus filters
  R->>V: Hybrid search (BM25 + embeddings) over approved documents
  V-->>R: Top passages with source IDs
  R-->>J: Passages, reranked
  J->>L: Answer only from these passages, cite IDs, return JSON
  L-->>J: answer, citations and confidence
  J->>J: Check citations are in the retrieved set
  J-->>C: Spoken answer plus "Source: GO 123/2024"
```

- **Corpus:** only approved official documents (government orders, scheme guidelines, FAQs), chunked by section, with metadata (state, scheme, effective dates, language).
- **Retrieval:** graph-filtered first, so the answer comes from the right state and version. Then hybrid search and a cross-encoder reranker.
- **Generation:** constrained to the retrieved passages. A citation check rejects answers whose citations weren't retrieved.
- **Evaluation:** a golden set of more than 2,000 questions per language, measured for faithfulness, answer correctness and citation accuracy. A release is blocked if faithfulness drops below 95%.

## 21. Knowledge graph design

```mermaid
erDiagram
  SCHEME ||--o{ ELIGIBILITY_RULE : has
  SCHEME ||--o{ DOCUMENT_REQ : requires
  SCHEME }o--|| DEPARTMENT : run_by
  DEPARTMENT }o--|| GOVERNMENT : part_of
  SERVICE ||--o{ STEP : has
  SERVICE }o--o{ OFFICE : delivered_at
  OFFICE }o--|| DISTRICT : located_in
  DISTRICT }o--|| STATE : in
  SCHEME ||--o{ APPEAL_ROUTE : has
  APPEAL_ROUTE }o--|| AUTHORITY : to
  CITIZEN_PROFILE }o--o{ SCHEME : eligible_for
  CITIZEN_PROFILE ||--o{ APPLICATION : files
  APPLICATION ||--o{ GRIEVANCE : may_raise
  GRIEVANCE }o--|| AUTHORITY : addressed_to
  SCHEME ||--o{ FRAUD_PATTERN : targeted_by
  SOURCE ||--o{ SCHEME : evidences
```

The graph answers questions like:
- "Which schemes does a 62-year-old widow in Thanjavur below the poverty line qualify for, and what single set of documents covers all of them?"
- "Who do I appeal to after the tahsildar rejects my application?"

---

# Part E · Engineering

> The prototype frontend is already Angular microfrontends (Sections 22 and 23 are implemented; see docs/FRONTEND_ARCHITECTURE.md). The backend moves from the prototype's Node server to **FastAPI services on Kubernetes**, chosen for large teams working independently, strong typing and the Python AI ecosystem.

## 22. Angular architecture

- **Angular** (latest LTS) with standalone components, signals for state, and the new control flow; zoneless change detection where stable.
- **PWA:** `@angular/service-worker`; app shell plus the last checklist and form cached offline; background sync for reminders.
- **Internationalisation:** runtime translation (Transloco) for 22 languages plus English, loaded per language; script-aware font loading.
- **Design system library:** `@wayfinder/ui`, built from the Section 10 tokens; documented in Storybook; accessibility tests (axe) in CI.
- **Voice SDK:** `@wayfinder/voice` wraps streaming ASR and TTS (WebSocket), with the Web Speech API as an offline fallback.
- **Performance budget:** under 170 KB of JS for the initial route; works on a ₹7,000 Android phone over 3G.

## 23. Microfrontend architecture

```mermaid
flowchart TB
  Shell["Shell (host): auth, language, voice SDK, design system, routing"]
  Shell --> MF1["mf-conversation: talk, cards, forms"]
  Shell --> MF2["mf-schemes: discovery, eligibility"]
  Shell --> MF3["mf-tasks: tracking, reminders"]
  Shell --> MF4["mf-grievance: grievance, appeal, RTI"]
  Shell --> MF5["mf-land: land and property"]
  Shell --> MF6["mf-wallet: DigiLocker documents"]
  Shell --> MF7["mf-alerts: fraud alert centre"]
  Shell --> MF8["mf-assisted: CSC and Asha operator console"]
```

- **Module Federation** (Native Federation for Angular) with a versioned contract for each remote.
- Shared singletons: Angular core, `@wayfinder/ui`, `@wayfinder/voice`, the i18n runtime.
- Each remote is owned by one team, deployed independently, and has feature flags.
- **Fallback:** if a remote fails to load, the shell shows a voice-only path to the same task.

## 24. FastAPI architecture

Python 3.12 and FastAPI, with **Clean Architecture** per bounded context:

```
service/
  domain/          # entities, value objects, domain events (pure Python)
  application/     # use cases (commands, queries): CQRS handlers
  infrastructure/  # repositories (SQLAlchemy), Kafka, external APIs
  api/             # FastAPI routers, Pydantic schemas, auth dependencies
```

**Bounded contexts (Domain-Driven Design):** Conversation · Knowledge · Eligibility · Application · Tracking · Grievance · Fraud · Identity & Consent · Notification · Content Ops.

- **CQRS:** commands write to PostgreSQL and emit events; queries read from projections (Postgres read models, OpenSearch, Redis).
- **Async throughout:** `asyncio`, `httpx`, with streaming endpoints for voice.
- **Contracts:** OpenAPI generated from Pydantic, and typed clients generated for Angular.

## 25. Event-driven architecture

```mermaid
flowchart LR
  Conv["conversation-svc"] -- IntentDetected --> K[(Kafka)]
  Elig["eligibility-svc"] -- EligibilityEvaluated --> K
  App["application-svc"] -- ApplicationDrafted / Submitted --> K
  Track["tracking-svc"] -- StatusChanged --> K
  Fraud["fraud-svc"] -- FraudSuspected --> K
  Content["content-ops-svc"] -- SchemeRuleChanged --> K
  K --> Notif["notification-svc: SMS, push, WhatsApp"]
  K --> WF["workflow-svc: reminders, escalation timers"]
  K --> Ana["analytics: anonymised"]
  K --> Proj["read-model projectors"]
```

- **Events** are CloudEvents in Avro, with a schema registry.
- **Delivery:** at-least-once, idempotent consumers, and an outbox pattern in each service.
- **Example:** a `SchemeRuleChanged` event re-evaluates affected saved profiles. Citizens who become newly eligible get a consented notification.

## 26. API design

Base path `/api/v1`. JSON; auth via OAuth 2.1 / OIDC; idempotency keys on every POST.

| Method and path | Purpose |
|---|---|
| `POST /conversations` | Start a session `{lang, channel}` → `{session_id}` |
| `WS /conversations/{id}/stream` | Bidirectional audio and text; partial transcripts; actions |
| `POST /conversations/{id}/turns` | Text turn `{text, confidence}` → `{actions[]}` |
| `GET /services?query=&state=&lang=` | Search service cards |
| `GET /services/{id}?state=&lang=` | Service card |
| `POST /eligibility/evaluate` | `{profile}` → `{matches[{scheme_id, status, reasons[], missing[]}]}` |
| `POST /applications` | Create a draft from a service plus answers → `{application_id, form}` |
| `GET /applications/{id}` | Draft and status |
| `POST /grievances` | Draft a grievance `{application_id?, issue}` → `{text, authority, portal}` |
| `POST /fraud/check-url` | `{url}` → `{verdict: official|suspicious|unknown, official_alternative}` |
| `POST /fraud/reports` | Citizen scam report |
| `GET/DELETE /me/profile` | View or delete the consented profile |
| `GET /me/consents`, `POST /me/consents` | Consent ledger |

The prototype's equivalents are `POST /api/interpret`, `POST /api/translate` and `GET /api/health`.

**Example action payload** (same shape the prototype engine emits):

```json
{ "actions": [
  { "type": "say", "text": "Which district are you in?", "listen": true },
  { "type": "progress", "step": 2, "total": 4, "title": "Birth certificate" },
  { "type": "chips", "items": [{ "label": "Madurai", "value": "Madurai" }] }
]}
```

## 27. Database design

| Store | Use |
|---|---|
| **PostgreSQL 16** (one schema per bounded context) | Profiles, consents, applications, grievances, content |
| **Neo4j or Postgres + Apache AGE** | Knowledge graph |
| **OpenSearch** | Service and scheme search (multilingual analysers) and BM25 |
| **pgvector / OpenSearch k-NN** | RAG embeddings |
| **Redis** | Sessions, rate limits, caching |
| **Object storage (S3-compatible, in-India regions)** | Government order PDFs; citizen uploads only with consent and encryption |

```mermaid
erDiagram
  CITIZEN ||--o{ CONSENT : grants
  CITIZEN ||--|| PROFILE : has
  CITIZEN ||--o{ APPLICATION : owns
  APPLICATION }o--|| SERVICE_VERSION : for
  APPLICATION ||--o{ APPLICATION_EVENT : history
  APPLICATION ||--o{ GRIEVANCE : raises
  SERVICE ||--o{ SERVICE_VERSION : versions
  SERVICE_VERSION ||--o{ SOURCE_REF : cites
  CITIZEN ||--o{ REMINDER : has
  FRAUD_REPORT }o--o| CITIZEN : filed_by
  CITIZEN {
    uuid id
    text phone_hash
    text preferred_lang
    timestamptz created_at
  }
  PROFILE {
    uuid citizen_id
    text state
    text district
    text age_band
    text occupation
    jsonb facts
  }
  CONSENT {
    uuid id
    text purpose
    timestamptz granted_at
    timestamptz revoked_at
  }
```

- **No Aadhaar number is stored, ever.** Identity uses a phone OTP or DigiLocker OIDC.
- Personal data is pseudonymised for analytics and kept no longer than its purpose requires (DPDP Act 2023).

## 28. Security design

- **Zero trust:** mTLS between services (service mesh); every call authenticated and authorised (OPA policies); no implicit network trust.
- **Identity:** citizens use OTP or DigiLocker OIDC; staff use SSO with MFA; operators get assisted-mode roles.
- **RBAC + ABAC:** roles are citizen, CSC operator, content editor, reviewer, analyst, admin. Attributes include state, district and purpose.
- **Encryption:** TLS 1.3 in transit; AES-256 at rest with KMS-managed keys and field-level encryption for personal data; keys rotated.
- **Consent:** a purpose-bound consent ledger aligned with DPDP 2023. Consent is revocable in one tap or by saying it, and revocation cascades to deletion.
- **Privacy by design:**
  - On-device rules first.
  - Raw audio is not stored by default.
  - Sensitive fields (Aadhaar, OTP, bank) are never collected by voice.
  - Data stays in India (data residency).
- **Audit trails:** append-only and tamper-evident (hash-chained) logs of admin actions, content changes and assisted-mode access. Citizens can see who accessed their data.
- **AppSec:**
  - Strict CSP (as in the prototype);
  - OWASP ASVS L2;
  - SAST, DAST and dependency scanning in CI;
  - signed images (cosign);
  - SBOMs;
  - yearly third-party penetration test and CERT-In-empanelled audit.
- **AI safety:**
  - Prompt-injection defences: only official corpus in RAG, and tool allow-lists.
  - Output schema validation.
  - No model output reaches the citizen without grounding.

## 29. Fraud detection framework

| Threat | Detection | Citizen protection |
|---|---|---|
| **Fake portals** | Allow-list of official domains (`*.gov.in`, `*.nic.in`, known exceptions); lookalike-domain detection; reports from citizens | "This site is not official. The official one is …" |
| **Agents overcharging** | Official fee always shown; spoken "pay X to agent" triggers a warning | "This service is free. You don't need to pay anyone." |
| **Forged or fake certificates** | Guidance to verify via the issuing portal or DigiLocker QR | Step-by-step verification |
| **Scholarship and job scams** | Pattern library (fee to apply, unofficial WhatsApp numbers, "guaranteed selection") | Proactive alerts in student and job journeys |
| **Loan scams** | Unregistered lenders, advance fees | Points to RBI-registered lenders and official MUDRA channels |
| **Land and registration scams** | EC gaps, multiple sales, power-of-attorney abuse red flags | Verification checklist before any payment |
| **Identity theft** | Never asks for OTP or Aadhaar; teaches "no official ever asks for your OTP" | Reminder in every journey that touches money |

**Pipeline:**
1. Citizen reports and journey signals feed in.
2. A rules and ML classifier scores them.
3. A human analyst reviews.
4. The pattern is published to the alert centre, and a `FraudSuspected` event notifies affected users.
5. Aggregated, anonymised trends are shared with state cyber cells.

## 30. Accessibility framework

- **Standard:** WCAG 2.2 AA and GIGW 3.0 (Indian government web guidelines).
- **Low literacy:** voice for everything; icons with labels; read-aloud; no essential information only in text.
- **Visual:** 4.5:1 contrast; scalable text up to 200%; senior mode; full screen-reader support (TalkBack, VoiceOver).
- **Motor:** touch targets at least 44 px, spaced at least 8 px apart; no drag-only actions; voice for everything.
- **Hearing:** captions for every spoken line; text-only mode.
- **Cognitive:** one question at a time; progress shown; nothing timed; plain language (about a class 5 reading level).
- **Testing:** automated axe checks in CI, plus usability sessions with elderly, low-literacy and disabled users in each pilot district.

## 31. Multilingual framework

- **Coverage:** all 22 scheduled languages plus English, in their own scripts: Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu and Urdu.
- **Tiers:**
  - *Tier 1:* full voice in and out, plus reviewed content.
  - *Tier 2:* voice in, plus machine-translated content with a glossary.
  - *Tier 3:* text, plus the nearest supported voice (for example Hindi for Maithili), always told to the user.
- **Cross-language answers:** yes/no, numbers and dates are understood in **every** language whatever language is selected. This is core to the prototype (`nlu.js`).
- **Translation quality:**
  - Bhashini plus an official-terms glossary (e.g. *patta*, *VAO*, *tahsildar* kept as known terms).
  - Native-speaker review for Tier 1 content.
  - Back-translation checks.
- **Dialects:** per-region vocabularies (Bhojpuri, Awadhi, Chhattisgarhi, Kongu, Dakhini…) feeding ASR biasing and NLU synonyms.
- **Code-mixing:** Tanglish, Hinglish and Banglish handled by language ID at the token level and transliteration.

---

# Part F · Delivery

## 32. Implementation roadmap

```mermaid
gantt
  title Wayfinder roadmap (indicative)
  dateFormat YYYY-MM-DD
  section Phase 0 · Prototype
  Hackathon prototype (this repo)        :done, p0, 2026-11-01, 30d
  section Phase 1 · MVP pilot
  Angular + FastAPI core, 25 services, 3 states :p1, 2027-01-01, 120d
  Pilot in 3 districts with CSCs                 :p1b, after p1, 90d
  section Phase 2 · State scale
  200 services, 10 states, tracking, grievances  :p2, 2027-08-01, 180d
  section Phase 3 · National
  All states and UTs, IVR and WhatsApp, fraud centre :p3, 2028-02-01, 270d
  section Phase 4 · Platform
  APIs for departments, deep integrations         :p4, 2028-11-01, 365d
```

## 33. MVP definition

**In scope:**
- **Languages:** Tamil, Hindi and English at Tier 1, plus 7 more at Tier 2.
- **Services:** 25 high-demand services across 3 states:
  - certificates (birth, death, income, caste, residence);
  - ration card;
  - old-age, widow and disability pensions;
  - PM-KISAN;
  - Ayushman card;
  - scholarships;
  - Aadhaar update guidance;
  - driving licence;
  - Udyam;
  - grievance (CPGRAMS).
- **Capabilities:** voice conversation, eligibility discovery, a pre-filled form, a checklist, reminders, a fraud-fee warning, and assisted mode for CSCs.

**Out of scope:** submitting directly into government systems (hand-off only); land lookups; legal case tracking.

**MVP success criteria:**

| Metric | Target |
|---|---|
| Task completion (citizen reaches a correct next step) | ≥ 70% |
| First-time acceptance of applications | ≥ 80% |
| Citizen satisfaction (voice survey) | ≥ 4.3 / 5 |
| Wrong-information rate (audited sample) | < 2% |

## 34. Infrastructure design

```mermaid
flowchart TB
  Users((Citizens)) --> CDN["CDN + WAF (in-India points of presence)"]
  CDN --> GW["API gateway: rate limits, auth"]
  subgraph RegionA["Region A: MeghRaj / empanelled cloud"]
    subgraph K8s["Kubernetes cluster"]
      Mesh["Service mesh (Istio, mTLS)"]
      Svcs["FastAPI services"]
      Voice["Voice gateway (WebSocket)"]
      Work["Workers: workflow, ingestion"]
    end
    PG[("PostgreSQL HA")]
    KF[("Kafka")]
    OS[("OpenSearch")]
    RD[("Redis")]
  end
  subgraph RegionB["Region B: second cloud (DR, active-passive)"]
    K8sB["Kubernetes standby"]
  end
  GW --> Mesh
  Svcs --> PG & KF & OS & RD
  Svcs --> LLMGW["Model gateway: Bhashini, LLM providers, GPU pool"]
  RegionA -. replication .-> RegionB
```

- **Multi-cloud:** a primary on a MeitY-empanelled cloud, disaster recovery on a second provider; Terraform for both; RPO ≤ 5 min, RTO ≤ 30 min.
- **Kubernetes:** autoscaling (HPA/KEDA on queue depth), separate node pools for voice and GPU, PodDisruptionBudgets.
- **DevOps:**
  - GitOps with Argo CD;
  - CI for tests, accessibility, security scans and an AI evaluation gate;
  - canary releases;
  - feature flags.
- **Observability:** OpenTelemetry traces, Prometheus and Grafana, and SLOs (p95 voice turn under 1.5 s; availability 99.9%).

## 35. Cost estimates

These are **planning estimates (≈, INR) for budgeting conversations only.** Real costs depend on provider contracts, Bhashini terms and usage patterns.

| Item | MVP pilot (≈ 1 lakh users, 12 months) | National (≈ 5 crore users per year) |
|---|---|---|
| Team (≈ 15 people → ≈ 120) | ≈ ₹3–4 cr | ≈ ₹30–40 cr / year |
| Cloud (Kubernetes, databases, storage, CDN) | ≈ ₹30–50 lakh | ≈ ₹8–15 cr / year |
| Speech (ASR and TTS) | ≈ ₹10–25 lakh (low if Bhashini is free for public good) | ≈ ₹5–20 cr / year |
| LLM calls (rules first, so only a share of turns use the LLM) | ≈ ₹5–15 lakh | ≈ ₹3–10 cr / year |
| Content operations (verification editors per state) | ≈ ₹40 lakh | ≈ ₹6–10 cr / year |
| Security audits, accessibility testing, pilots | ≈ ₹30 lakh | ≈ ₹3 cr / year |

**Unit economics target:** under ₹10 per completed task at national scale. That compares with the ₹100–₹1,000 that citizens often pay agents.

## 36. Risk analysis

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Wrong or outdated information** | High | High | Source on every fact; freshness flags; two-person review; "I'm not sure" fallback |
| **Speech accuracy in dialects or noise** | High | Medium | Read-back below confidence 0.6; choices; text fallback; dialect data collection with consent |
| **Voice or LLM provider cost rises or outage** | Medium | High | Provider-agnostic gateway; Bhashini default; rules-first design keeps the app working without the LLM (as the prototype does) |
| **Government API availability** | Medium | Medium | Hand-off with deep links; status by reminders when there is no API |
| **Privacy breach** | Low | Very high | Minimal data; no Aadhaar storage; encryption; zero trust; audits |
| **Seen as an unofficial or fake service** | Medium | High | Clear "guide, not government" labelling; partner with states and CSCs; never imitate government branding |
| **Misuse by agents at scale** | Medium | Medium | Assisted-mode logging; consent per citizen; rate limits |
| **Model hallucination** | Medium | High | Structured output; grounding with a citation check; evaluation gate |
| **Adoption among non-users of smartphones** | High | Medium | IVR and missed-call channel; CSC, Asha and SHG champions |

## 37. Governance model

- **Steering committee:** product lead, a state government nodal officer per pilot state, an accessibility advocate, a legal and privacy officer.
- **Content governance:**
  - Each state has verified editors (preferably trained CSC or district staff).
  - Every rule change needs **author + reviewer**.
  - Each change links to its government order or official page.
  - Changes are versioned and can be rolled back.
- **AI governance:**
  - Model cards;
  - an evaluation dashboard per language;
  - a bias review (language, gender, caste and region parity in task completion);
  - incident response for harmful outputs.
- **Privacy governance:** a DPDP-compliant Data Protection Officer, a grievance officer, published retention schedules, and an annual privacy audit.
- **Transparency:** a public dashboard of coverage, accuracy audits and fraud trends.

## 38. Adoption strategy

1. **Go where people already ask for help:**
   - CSCs and e-sevai centres (assisted mode turns each operator into a multiplier);
   - Asha and Anganwadi workers;
   - SHGs;
   - farmer producer organisations;
   - college NSS units.
2. **Moments that matter:** birth registration at PHCs; pension drives; PM-KISAN eKYC deadlines; scholarship season.
3. **Word of mouth by WhatsApp:** shareable checklists (already in the prototype) carry the brand to families.
4. **Local voices:** short radio and YouTube spots in dialect; panchayat meeting demos.
5. **Trust signals:** "free, never asks for OTP, shows the official fee". These are repeated in every journey.

**Growth targets (≈):**

| Milestone | Users |
|---|---|
| Pilot | 1 lakh |
| End of phase 2 | 50 lakh |
| End of phase 3 | 5 crore |

## 39. Public sector rollout strategy

- **Positioning:** a citizen-side companion that **sends** citizens to official systems with complete, correct applications. It reduces rejections and footfall for departments. It does not compete with them.
- **Entry:**
  - Pilot with one or two state e-governance societies and district collectors.
  - Integrate with CSC SPV for the assisted channel.
  - Align with the Bhashini, API Setu, DigiLocker and myScheme ecosystems.
- **Procurement paths:** GeM listing; innovation challenges (MeitY Startup Hub, state startup missions); CSR-funded district pilots.
- **Evidence:** a randomised pilot measuring rejection rates, office visits and the time to benefit, so departments see the savings.
- **Hand-over options:** open-source the core (Digital Public Good) and offer an operations contract.

## 40. Investor-ready vision

- **Problem size:** hundreds of millions of citizens; lakhs of crores in entitlements going unclaimed or reaching people late (≈, to quantify with myScheme and DBT data); a large informal agent economy.
- **Wedge:** a voice-first, 22-language, trust-first guide. It has a working prototype today, and its rules-first AI costs a fraction of LLM-only designs.
- **Moat:**
  - a verified, versioned national knowledge graph of services and rules;
  - dialect speech data, collected with consent;
  - CSC and state distribution;
  - trust.
- **Business model** (citizens never pay):
  1. state and department SaaS / outcome contracts (cost per application accepted);
  2. CSR and philanthropic funding for underserved districts;
  3. APIs for banks, insurers and NBFCs that need verified scheme-eligibility checks (with consent).
- **Impact metrics as product metrics:** tasks completed without a middleman, rupees of benefits unlocked, and rejections avoided.

---

## Appendix A · How the prototype maps to this blueprint

| Blueprint component | Prototype today (this repo) |
|---|---|
| Voice AI layer | Browser `SpeechRecognition` + `speechSynthesis`, with natural-voice ranking (`libs/voice`) |
| NLU: rules first | `libs/core/src/lib/nlu.js`: yes/no in many scripts, numbers, relative dates, intents, language switch |
| NLU: LLM fallback, structured output | `server/ai.js` → Claude with a typed JSON schema (only when a key is set) |
| Journey engine | `libs/core/src/lib/engine.js` conversation state machine |
| Service card / knowledge base | `libs/assets/public/data/services.json` (10 services; sample data, not yet verified) |
| Eligibility and recommendation | Discovery in `engine.js` (3 questions → up to 3 schemes) |
| Application wizard | Pre-filled form, edit by number, print to PDF |
| Workflow and reminders | Next-step reminder stored on the device |
| Trust and safety | Sensitive fields never asked by voice; official source line on cards; strict CSP and rate limits |
| Multilingual framework | 23 languages (`libs/core/src/lib/i18n.js` and `libs/assets/public/data/lang`); all text ready-made, no key needed |
| PWA, offline | Angular service worker, manifest, offline checklist |
| Design system | `libs/ui` tokens (Section 10) |

## Appendix B · Microservice catalogue

| Service | Context | Owns | Key events |
|---|---|---|---|
| `conversation-svc` | Conversation | Sessions, turns | `IntentDetected`, `TurnCompleted` |
| `voice-gateway` | Conversation | Streaming ASR and TTS proxy | — |
| `nlu-svc` | Conversation | Rules plus the LLM interpreter | — |
| `knowledge-svc` | Knowledge | Service cards, schemes, graph | `SchemeRuleChanged` |
| `rag-svc` | Knowledge | Corpus, retrieval | — |
| `eligibility-svc` | Eligibility | Rules engine, recommendations | `EligibilityEvaluated` |
| `application-svc` | Application | Drafts, forms | `ApplicationDrafted`, `ApplicationSubmitted` |
| `tracking-svc` | Tracking | Status connectors | `StatusChanged` |
| `grievance-svc` | Grievance | Drafts, hand-offs | `GrievanceDrafted` |
| `fraud-svc` | Fraud | Patterns, URL checks, reports | `FraudSuspected` |
| `identity-svc` | Identity & consent | Auth, consent ledger | `ConsentGranted`, `ConsentRevoked` |
| `notification-svc` | Notification | SMS, push, WhatsApp | — |
| `workflow-svc` | Workflow | Timers, reminders, escalation | `ReminderDue` |
| `content-ops-svc` | Content ops | Editor workflow, reviews | `ContentPublished` |
| `analytics-svc` | Analytics | Anonymised metrics | — |

---

*Vazhikaatti | Wayfinder: Your Rights. Your Government. Your Guide.*
