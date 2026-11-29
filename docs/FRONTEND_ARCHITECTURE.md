# Vazhikaatti | Wayfinder — Frontend Architecture

**What this document covers:** how the frontend in this repository is built and run today.

> Everything below runs in the repository and is checked by `npm run build` and `npm test`.
> Where something is a plan rather than built, it says **(planned)**.

**At a glance**

| Area | Choice |
|---|---|
| Framework | Angular 22.3 (latest stable; requirement was 20+) with TypeScript 6 |
| Components and state | Standalone components, Signals, zoneless change detection |
| Rendering and offline | SSR (shell), PWA (service worker, Background Sync, offline mode) |
| Composition | Module Federation via **Native Federation** (the esbuild-based implementation for Angular) |
| Workspace | **Nx 24** monorepo |
| Size | 1 shell + 19 microfrontends + 4 shared libraries |

---

## 1. Angular architecture

| Concern | Choice | Where |
|---|---|---|
| Components | Standalone only (no NgModules), `OnPush` everywhere | every `*.ts` component |
| Reactivity | Angular **Signals** (`signal`, `computed`, `effect`, `input`, `model`, `viewChild`) | everywhere |
| Change detection | **Zoneless** (`provideZonelessChangeDetection`), no zone.js | `apps/*/src/app/app.config.ts` |
| State | **NgRx Signal Store** (`@ngrx/signals`) | `libs/state` |
| Async streams | **RxJS** for router events, online/offline, service-worker updates, speech recognition | `apps/shell/src/app/app.ts`, `libs/voice` |
| Templates | Built-in control flow (`@if`, `@for`, `@switch`) | everywhere |
| Forms | Reactive forms with typed `FormBuilder.nonNullable`, validators, accessible errors | `mfe-auth`, `mfe-grievance`, `mfe-fraud` |
| Router | Lazy federated routes; `withComponentInputBinding` (query params become inputs, e.g. `/voice?ask=…`) | `apps/shell/src/app/app.routes.ts` |
| CDK / Material | Material snack bar and progress bar in the shell; Material tokens mapped onto our design tokens | `apps/shell` |
| SSR | `@angular/ssr` with hybrid render modes | `apps/shell/src/app/app.routes.server.ts` |

## 2. Nx monorepo structure

```
.
├── apps/
│   ├── shell/                 host: SSR, PWA, navigation, settings, emergency mode
│   ├── mfe-auth/              1  Authentication
│   ├── mfe-voice/             2  Voice Assistant
│   ├── mfe-schemes/           3  Scheme Discovery (eligibility engine)
│   ├── mfe-services/          4  Government Services (search)
│   ├── mfe-land/              5  Land & Property
│   ├── mfe-certificates/      6  Certificates
│   ├── mfe-education/         7  Education Services
│   ├── mfe-employment/        8  Employment Services
│   ├── mfe-agriculture/       9  Agriculture Services
│   ├── mfe-healthcare/        10 Healthcare Services
│   ├── mfe-business/          11 Business Services
│   ├── mfe-legal/             12 Legal Assistance
│   ├── mfe-grievance/         13 Grievance Portal
│   ├── mfe-fraud/             14 Fraud Protection Center
│   ├── mfe-wallet/            15 Document Wallet
│   ├── mfe-dashboard/         16 Citizen Dashboard
│   ├── mfe-notifications/     17 Notifications
│   ├── mfe-analytics/         18 Analytics
│   └── mfe-admin/             19 Administration Portal
├── libs/
│   ├── core/    @vk/core   conversation engine, multilingual NLU, 23 languages, domain registry,
│   │                       data contracts, eligibility rules engine, helplines, LanguageService, CatalogService
│   ├── ui/      @vk/ui     design system: tokens + theme engine (CSS), components, ThemeService
│   ├── voice/   @vk/voice  SpeechService: recognition (RxJS) + synthesis (signals)
│   ├── state/   @vk/state  Signal Stores: SessionStore (auth), CitizenStore, OutboxStore
│   └── assets/            fonts (SIL OFL), icon, data/services.json, data/domains.json
├── server/                Node server: API + SSR handler + microfrontend static hosting
├── tools/
│   ├── remotes.mjs        the list of microfrontends (name, dev port, route)
│   ├── workspace.mjs      generates/refreshes every app's project.json, tsconfig, federation config
│   └── collect-dist.mjs   post-build checks + service-worker manifest for federated files
└── test/                  node:test suites (conversation engine, eligibility, data contract, API)
```

**Shell vs microfrontends.** The shell is the only app counted separately from the 19 microfrontends. It owns layout, navigation, settings, SSR, the PWA and offline emergency mode.

**Dependency rules:**
- `core` depends on nothing.
- `ui` depends on `core`.
- `voice` depends on `core`.
- `state` depends on `core`.
- Apps depend on libraries, never on each other.
- Apps talk to each other only through the router (URLs such as `/voice?ask=…`) and the shared stores.

**Adding a microfrontend** takes three steps:
1. Add one line to `tools/remotes.mjs`.
2. Add one entry to `DOMAINS` in `libs/core/src/lib/domains.ts`.
3. Run `npm run workspace:sync`, which scaffolds the app with the standard config.

The shell's routes and navigation come from `DOMAINS`, so nothing else changes.

## 3. Module Federation setup (Native Federation)

```mermaid
flowchart LR
  Browser --> Shell["shell (host)<br/>initFederation('federation.manifest.json')"]
  Shell -- "import map: Angular, RxJS, @vk/* (singletons)" --> Shared[(shared bundles)]
  Shell -- "loadRemoteModule('mfe-voice', './routes')" --> V["/mfe/mfe-voice/remoteEntry.json"]
  Shell --> S["/mfe/mfe-schemes/remoteEntry.json"]
  Shell --> More["… 17 more remotes"]
```

- **Every app** has a `federation.config.mjs` (generated by `tools/workspace.mjs`):
  - `shared: fromPackageJson()` shares all npm dependencies, with Angular secondaries patched in.
  - `sharedMappings: mappingsFromWorkspace({ singleton: true })` shares the `@vk/*` libraries **as singletons**. That is how the shell and all 19 remotes share one router, one `SessionStore`, one `LanguageService` and one `ThemeService`.
- **Each remote exposes** `./routes` (its `remote.routes.ts`).
- **The shell** reads `federation.manifest.json` at startup, then lazy-loads each remote when its route is first visited:
  - Production uses `/mfe/<name>/remoteEntry.json`.
  - `federation.manifest.dev.json` maps the same names to `localhost:42xx`.
  - Any entry can point to another server or CDN, which is what makes independent deployment possible.
- **Runtime isolation:** if a remote is down or offline, `loadRemoteModule` fails inside `loadChildren`. The shell then shows a "couldn't load, try again / emergency numbers" page instead of a blank screen.
- **Why Native Federation:** it is Module Federation for Angular's esbuild application builder, using browser-native ES modules and import maps (with `es-module-shims`). Builds take seconds instead of minutes, and it supports SSR.

## 4. Microfrontend boundaries

| # | Microfrontend | Route | Owns | Reads / writes shared state |
|---|---|---|---|---|
| 1 | Authentication | `/auth` | Local profile sign-in, consent switches, wipe-device | `SessionStore` (write) |
| 2 | Voice Assistant | `/voice` | Speech in/out, conversation, answer cards, pre-filled form, print | `CitizenStore` tasks, reminders, documents, events |
| 3 | Scheme Discovery | `/schemes` | Questionnaire + explainable eligibility (`evaluateSchemes`) | `CitizenStore.profile` (with consent) |
| 4 | Government Services | `/services` | Search across every guide, including identity documents | — |
| 5–12 | Land, Certificates, Education, Employment, Agriculture, Healthcare, Business, Legal | `/<domain>` | Domain guides (`VkDomainPage`) and a domain tool each: land pre-purchase checklist, job-offer check, registration helper, legal triage | — |
| 13 | Grievance Portal | `/grievance` | Complaint drafting (validated form), letter, copy/print, CPGRAMS hand-off, drafts | `CitizenStore.drafts` |
| 14 | Fraud Protection Center | `/fraud` | Official-website checker, scam library, scam report (offline queue) | `OutboxStore`, notices |
| 15 | Document Wallet | `/wallet` | Which documents you have, what your tasks still need | `CitizenStore.documents` |
| 16 | Citizen Dashboard | `/dashboard` | Tasks, status, next step, document progress | `CitizenStore.tasks` |
| 17 | Notifications | `/notifications` | Reminders and alerts | `CitizenStore.reminders`, `notices` |
| 18 | Analytics | `/analytics` | Private on-device insights (consent-gated) | `CitizenStore.events` |
| 19 | Administration Portal | `/admin` (operators only) | API health, live microfrontend registry, knowledge-base coverage, scam-report trends | `/api/health`, `/api/reports/summary` |

**Ownership:** one team per row. Each remote builds, versions (its own `remoteEntry.json`) and deploys on its own. Each can also run on its own for development: `npm run serve:remote mfe-voice` on port 4202.

## 5. Folder structure inside an app

```
apps/mfe-<name>/
  federation.config.mjs     exposes './routes'; shared + sharedMappings (generated)
  project.json              Nx targets: build (federation), esbuild, serve, serve-original
  src/
    main.ts / bootstrap.ts  standalone bootstrap (used only when run on its own)
    app/
      remote.routes.ts      the public surface: Routes mounted by the shell
      <name>.page.ts        feature component(s)
      app.ts / app.routes.ts  standalone dev host (mounts remote.routes at the same path)
```

## 6. State management strategy

| Kind of state | Tool | Scope |
|---|---|---|
| Component UI state | `signal` / `computed` in the component | one component |
| Cross-microfrontend state | **NgRx Signal Store** in `@vk/state`, `providedIn: 'root'`, shared as a federation singleton | whole platform |
| Preferences (language, theme, voice speed) | services with signals (`LanguageService`, `ThemeService`, `SpeechService`) | whole platform |
| Persistence | `persistState()` keeps each store in `localStorage` (browser only, a no-op during SSR) | device |
| Offline submissions | `OutboxStore` in IndexedDB; Background Sync (`sync` event in `sw.js`) plus an `online` listener | device to server |

**The stores:**
- **`SessionStore`:** `user`, `consent`. Computed `signedIn`, `isOperator`. Methods `signInLocal`, `signOut`, `setConsent`.
- **`CitizenStore`:** `tasks`, `reminders`, `documents`, `notices`, `profile`, `events`, `drafts`. Computed `activeTasks`, `dueReminders`, `unread`. `track()` and `setProfile()` respect consent.
- **`OutboxStore`:** `post(url, body)` returns `'sent' | 'queued'`. Data lives in IndexedDB, which `apps/shell/public/sw.js` reads to send after the tab is closed.

**Rule:** an effect that writes to a store reads its inputs, then writes inside `untracked()`, so it can never re-trigger itself.

## 7. Design system architecture (`@vk/ui`)

**Tokens and theme engine** live in `libs/ui/src/styles/vazhikaatti.css`, loaded by every app after the Angular Material theme.

Colour, type, radius and motion tokens come in light and dark, with every text pair at 4.5:1 contrast or better. The theme engine is a set of `data-*` attributes on `<html>`, driven by the `ThemeService` signal:

| Attribute | Values | Effect |
|---|---|---|
| `data-theme` | `system` / `light` / `dark` | Colour scheme |
| `data-contrast="high"` | on/off | High contrast mode |
| `data-text` | `large` / `xl` | Large font mode. All sizes are rem, so the whole UI scales. |
| `data-motion="reduce"` | on/off | Turns off animation (also follows the OS setting) |
| `data-mode` | `senior` / `farmer` / `student` / `business` | Senior (elder) mode adds large text, calm motion and slow speech. The other modes reorder topics. |

**Colour-blind support:** state is never shown by colour alone. Every status has an icon and a word as well.

**Components:**

| Category | Components |
|---|---|
| Base | `VkIcon` (SVG drawn from data, so it renders on the server too), `VkPageHeader`, `VkTile`, `VkEmpty`, `VkBar` |
| Accessibility | `VkSheet` (native `<dialog>`, focus-trapped, Esc / backdrop close), `VkSwitch` (`role="switch"`), `VkSegmented` (radio group), skip link, live regions |
| Forms | `VkField` (label, help and error wired by id, `aria-invalid`), `.input`, `.select`, `.textarea`, `.choice` radios |
| Voice | Voice orb and mic states (listening, speaking, thinking), live interim transcript, replay buttons. These live in `mfe-voice` and use `@vk/voice`. |
| Government workflow | `VkChecklist` (documents), `VkSteps` (timeline), `VkFacts` (where / fee / time), `VkSource` (official source + sample-data label), `VkGuideCard` |
| Citizen assistance | `VkDomainPage`, `VkCallout` (tip / warning / scam / OK), helpline rows, "Ask by voice" hand-off |

## 8. Routing architecture

- **The shell owns the top-level URL space.** `app.routes.ts` creates one lazy route per entry in `DOMAINS`:
  `{ path: id, loadChildren: () => loadRemoteModule({ remoteName, exposedModule: './routes' }) }`.
- **Guards:** `/admin` has a `canMatch` guard (`operatorGuard`) that redirects to `/auth?next=/admin`.
- **Server render modes** (`app.routes.server.ts`):
  - `''`, `/emergency` and `/menu` use **RenderMode.Server**, so they show on a slow 2G phone before any JavaScript.
  - Microfrontend routes use **RenderMode.Client**, because they need speech, storage and runtime federation.
  - On the server, remote `loadChildren` resolve to `[]`, so route extraction at build time never waits on federation.
- **Deep links work:**
  - `/voice?ask=I need a birth certificate` starts the conversation with that sentence.
  - `/auth?next=/admin` returns to the admin portal after sign-in.

## 9. Shared libraries

| Library | Public API (barrel `src/index.ts`) |
|---|---|
| `@vk/core` | `Conversation`, NLU (`parseYesNo`, `parseNumber`, `parseDate`, `detectServices`, …), `LANGUAGES` (23), `t`, `ui`, `DOMAINS`, `evaluateSchemes`, `HELPLINES`, `LanguageService`, `CatalogService`, data types |
| `@vk/ui` | `VkIcon`, components above, `VkGuideCard`, `VkDomainPage`, `ThemeService`, `useCopy` |
| `@vk/voice` | `SpeechService`: `listen(code): Observable<Heard>`, `speak(texts, code)`, `status`, `interim`, natural-voice ranking, rate, hands-free. `useWispr(true)` switches speech-to-text to **Wispr Flow**: `recorder.ts` records one utterance (silence detection), converts it to 16 kHz mono WAV, and `POST /api/transcribe` forwards it with the server-side key. On failure it falls back to the browser recogniser. |
| `@vk/state` | `SessionStore`, `CitizenStore`, `OutboxStore`, `uid` |

`engine.js`, `nlu.js` and `i18n.js` are framework-free ES modules, so the same code runs in Angular and headless in Node tests.

## 10. Authentication architecture

**Today:**
- **Local, on-device profile:** name, state, district, and role (citizen or assisted-service operator). It is stored in `SessionStore`, with no password and no server account.
- **Consent switches** for personalisation and analytics.
- **"Delete everything on this phone"** clears all stored data.
- **One instance for everyone:** every microfrontend reads the same `SessionStore` instance through federation.
- **Role-based access:** `operatorGuard` protects the admin portal.

**(planned)**
- Phone OTP and DigiLocker OIDC sign-in behind the same `SessionStore` API.
- Server-side sessions as HttpOnly cookies.
- Server-enforced roles.

Until keys exist, the sign-in screen shows those options as "coming soon" rather than pretending they work.

## 11. Build & deployment strategy

| Step | Command | Result |
|---|---|---|
| Build everything | `npm run build` | `nx run-many -t build` builds 20 apps in parallel, then `tools/collect-dist.mjs` |
| Post-build | `collect-dist.mjs` | Checks every `remoteEntry.json` and the SSR bundle exist. Regenerates `ngsw.json` so the shared bundles and the files of all 19 microfrontends are hash-listed for the service worker. |
| Run | `npm start` | `server/server.js`: API, `/mfe/*` static, shell static, SSR. One port (3000). |
| Container | `docker compose up` | Multi-stage Dockerfile: Node 22 build stage, then a slim runtime. No keys needed. |

**Server behaviour:**
- **Compression:** Brotli/gzip for every text asset, compressed once and cached. For example, `services.json` goes from 100 KB to 17 KB.
- **Caching:** hashed files get `immutable`; HTML, data and the service worker get `no-cache`.
- **Security headers:** strict CSP (`script-src 'self' blob:` plus build-time hashes for Angular's inline script), `frame-ancestors 'none'`, `nosniff`, `no-referrer`. The Permissions-Policy allows the microphone for this site only.

**Independent deployment (planned):** each remote can be uploaded on its own to any static host or CDN, by changing its line in `federation.manifest.json` and nothing else.

## 12. CI/CD strategy

`.github/workflows/ci.yml` runs on every push and PR:
1. `npm ci`
2. `npm test` (conversation engine, eligibility, data contract, API validation)
3. `npm run build` (all 20 apps + federation checks)
4. Start the server and smoke-test `/api/health`, SSR `/` and one `remoteEntry.json`

**(planned):**
- `nx affected -t build test` so only changed microfrontends rebuild.
- One deploy job per remote, uploading `dist/apps/<name>/browser`.
- Lighthouse and axe accessibility budgets.
- Release notes from conventional commits.

## 13. Performance optimisation strategy (2G/3G, low-end Android)

**Rendering and loading:**
- **SSR first paint** for the shell pages, with hydration on top.
- **Network-first navigations** in the service worker: SSR when online, cached app shell when offline.
- **Small initial load:** about 340 KB compressed on the first visit (shell, Angular and the first screen), then cached. Each microfrontend loads only when its route is opened. Shared Angular / RxJS / `@vk/*` are downloaded once and shared by all remotes.
- **Compression and caching:** Brotli for every text asset; immutable hashed bundles.

**Offline:**
- **Service worker prefetch:** app shell, fonts, data, and the own code of the offline-first microfrontends (voice, tasks, documents, reminders).
- **Emergency offline mode:** helplines are bundled into the shell and work with no network. Sections opened once keep working offline.

**Fonts and code size:**
- **Self-hosted fonts** split by `unicode-range` (Latin, Tamil, Devanagari): a page downloads only the scripts it shows.
- **Lean change detection:** zoneless + `OnPush` + signals means no zone.js and fewer checks.
- **Budgets:** initial bundle warning at 900 KB raw.

## 14. Accessibility (WCAG 2.2 AA)

**Visual and motion:**
- Semantic landmarks (`header`, `nav`, `main`, `footer`) and a skip link.
- Visible focus ring.
- Large-font, high-contrast, reduced-motion and elder modes.
- RTL for Urdu, Kashmiri and Sindhi.

**Touch and reading:**
- Touch targets at least 44 px.
- Live regions for the conversation and status.
- Every icon is decorative, with visible text beside it.

**Forms and controls:**
- Labelled with errors announced (`role="alert"`) and tied to the field.
- Radio groups and switches use proper roles.
- Voice navigation: say what you need, and the assistant opens the right service.

## 15. Known limits

- **Text:** the voice assistant, navigation, headings and service details are in 23 languages (20 of them AI-translated ahead of time and checked automatically). The detailed guides inside the domain microfrontends are in English.
- **Sign-in:** local only; OTP and DigiLocker need keys (see Section 10).
- **Content:** guides, schemes and fees are **sample data** written from general knowledge. Each links to its official source and must be verified before real use.
- **Offline voice:** speech recognition comes from the browser and needs a network in Chrome. Offline, the typed conversation and checklists still work.
