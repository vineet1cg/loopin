# React Native Production Architecture Blueprint (ChallanFlow MVP)

**Goal:** Ship a production-ready, thoroughly tested, offline-first React Native application built for **budget Android phones** (₹10k–₹15k, 3–4 GB RAM, Android 11–14, flaky 4G inside metal-roofed industrial sheds) alongside **iOS** for factory promoters and CAs.

---

## 1. Core Stack & Runtime Baseline

- **Framework:** **Expo (Prebuild / Continuous Native Generation)** with **EAS Build & EAS Update** (Expo Go is not viable because offline SQLite, VisionCamera, and native crash reporting require custom native modules).
- **Runtime:** React Native **New Architecture (Bridgeless Mode — Fabric + TurboModules + JSI)** with **Hermes** engine enabled for fast cold starts and low memory footprint on 3–4 GB RAM Android devices.
- **Navigation:** **Expo Router** (typed file-based routes + deep links so WhatsApp job-worker links open directly to a specific Challan Confirmation screen).
- **Language & Validation:** Strict **TypeScript** + **Zod** schemas shared between mobile client and backend API contracts (especially Rule-55 mandatory fields, HSN codes, GSTIN regex/checksums).

---

## 2. Offline Behavior & Data Sync Strategy

Factory gates and *karkhana* sheds have dead zones and power/Wi-Fi drops. **The UI must never block on the network.**

### Local Storage & Sync Model
- **Local DB:** `expo-sqlite` (or `op-sqlite`) wrapped with **Drizzle ORM** for typed relational queries and deterministic local schema migrations, paired with **MMKV** (`react-native-mmkv`) for fast synchronous key-value prefs (active plant ID, auth tokens metadata, last sync cursor).
- **Append-Only Event / Outbox Pattern (Not Naive Row Overwrites):**
  - Two-party challan workflows (Principal sends 500 pcs → Job-Worker confirms 495 pcs received → Principal logs 420 OK + 30 scrap returned) must **never** suffer silent Last-Write-Wins (LWW) row overwrites if both parties act while offline.
  - Every field action writes locally to two tables inside a single SQLite transaction:
    1. Projected local read tables (`challans`, `challan_items`, `challan_events`) so UI updates instantaneously.
    2. An ordered `sync_outbox` queue with client-generated **UUIDv7** `idempotency_key`, `entity_type`, `payload_json`, `retry_count`, and `status` (`pending | uploading_media | failed | synced`).
- **Media & Attachment Pipeline (Critical on Budget Android):**
  - Photos of paper challans, weighbridge slips, and defective parts are captured, downscaled/compressed locally (e.g., max 1600px, ~250–400 KB WebP/JPEG via `expo-image-manipulator`), and stored in `expo-file-system` (`documentDirectory`, never `cacheDirectory` which the OS can evict).
  - Sync engine uploads media via **pre-signed S3/R2 URLs** *before* committing the referencing `challan_event` payload, or binds a `media_local_id` that resolves server-side once uploaded, preventing broken image links on dropped 4G.
- **Sync Triggers:** `@react-native-community/netinfo` reachability listener + `AppState` foreground resume + exponential backoff retry worker + explicit **"Sync Now / 3 Pending"** status pill visible on every screen so gatekeepers trust that data isn't lost.

---

## 3. Device APIs & Native Capabilities

- **Camera & Document OCR (`react-native-vision-camera` + Frame Processors / On-Device ML Kit):**
  - Live document-edge guidance for scanning printed/handwritten Rule-55 challans, lorry receipts, and weighbridge slips.
  - Basic on-device barcode/QR reading (for factories that already print barcodes on Tally challans or E-Way Bills—scanning the E-Way Bill QR extracts invoice/challan metadata instantaneously!).
  - Fallback: upload compressed image to backend async OCR worker (vision LLM / structured extractor) and push a notification/draft back for 1-tap human confirmation.
- **Vernacular Audio Capture (`expo-av` / `expo-audio`):**
  - Push-to-talk defect/scrap voice note button (AAC/m4a compressed at low bitrate, ~16–32 kbps for fast upload on 2G/3G fallback).
  - Server-side Indic ASR + LLM extraction converts Hindi/Tamil/Gujarati/Marathi/Punjabi speech into structured fields (`ok_qty`, `scrap_qty`, `defect_reason`, `notes`) while preserving the raw audio clip as audit evidence.
- **WhatsApp Deep-Linking & Fallback Confirmation:**
  - Not every job-worker will install the app on Day 1.
  - Generating a challan produces an authenticated **short link** (WhatsApp Share Intent / automated WhatsApp Business API message) opening a lightweight mobile-web confirmation view (or Universal/App Link into React Native if installed) so the external job-worker can tap **"Confirm 500 pcs Received"** or **"Flag Shortage"** in 5 seconds.
- **Haptics & Low-Literacy UX:**
  - High-contrast large tap targets, bilingual UI labels (`en` + `hi`/`gu`/`ta`/`mr` via `i18next`), and `expo-haptics` feedback on scan/submit for noisy shop floors.

---

## 4. Auth, Multi-Tenancy & Compliance

- **Authentication:** Passwordless **Phone + OTP** (India DLT-registered SMS template via MSG91/Kaleyra/Twilio or Supabase/Firebase Phone Auth) — factory gatekeepers and *karkhana* supervisors rarely use corporate email.
- **Token Storage:** Short-lived JWT access tokens + rotating refresh tokens stored strictly in **`expo-secure-store`** (Android Keystore / iOS Keychain), never AsyncStorage.
- **Multi-Tenant Entity Model (GSTIN-Anchored):**
  - Users can belong to multiple organizations (crucial for a job-worker receiving challans from 6 different principal factories!).
  - **Roles:** `OWNER_PROMOTER`, `ACCOUNTS_CA` (exports ITC-04 & Tally XML), `GATE_SUPERVISOR` (create/receive challans, cannot delete audit history), `EXTERNAL_JOB_WORKER` (view/confirm assigned challans only).
  - Row-Level Security (RLS) in PostgreSQL ensures strict tenant isolation between competing factories using the same job-worker.
- **DPDP Act Readiness:** Explicit consent capture for phone/voice/photo processing, signed short-lived media URLs, and immutable audit logs for GST compliance records.

---

## 5. Backend & Accounting Interop (Minimal, Reliable MVP)

- **API & Database:** Node.js/TypeScript (Fastify or NestJS) or Go + **PostgreSQL** (with RLS) + Redis/BullMQ for async OCR, Indic STT, and WhatsApp notification jobs.
- **Object Storage:** Cloudflare R2 or AWS S3 (`ap-south-1` Mumbai) for low-latency Indian uploads and zero/low egress costs.
- **Tally Prime & GST ITC-04 Bridge:**
  - **MVP Export:** One-click **Tally XML** voucher import file (Material Out / Material In Job Work vouchers) + **GST Portal-compatible Form ITC-04 Excel/JSON** (Tables 4, 5A, 5B, 5C) + automated 300-day / 330-day / 355-day aging alerts via push/WhatsApp before the 365-day deemed-supply deadline.
  - **Phase 2:** Lightweight local Tally Connector agent (Windows tray service talking to Tally Prime XML-over-HTTP port `9000`) for hands-free two-way sync.

---

## 6. Production Quality, Testing & Error Handling Bar

Because the goal is production-ready software—not a throwaway prototype—the repo should enforce:

1. **Automated Test Pyramid:**
   - **Unit Tests (Jest):** Pure TypeScript business logic—ITC-04 aging calculations, partial-return balance math, scrap/process-loss tolerance checks, Rule-55 schema validation, and sync-outbox state transitions.
   - **Component & Integration Tests (Jest + React Native Testing Library):** Offline form submission writing to SQLite outbox, retry UI states, bilingual rendering, role-gated actions.
   - **E2E Tests (Maestro):** Critical flows executed in CI against Android emulators (create challan offline → toggle airplane mode off → verify outbox drains and sync badge clears).
2. **Error Handling & Observability:**
   - **Sentry (`@sentry/react-native`):** Integrated with EAS Build for automatic source-map uploads, native crash/ANR tracking on low-RAM Android devices, and Breadcrumbs for SQLite/sync failures.
   - **React Error Boundaries + Dead-Letter Sync Recovery:** If a single outbox mutation gets a permanent `4xx` server rejection (e.g., invalid GSTIN or duplicate challan number), quarantine that item in a visible **"Needs Review"** state rather than blocking the entire FIFO sync queue behind it!
3. **Documentation:**
   - Keep `doc/adr/` Architecture Decision Records for sync schema, conflict rules, and Tally XML mapping, plus typed OpenAPI/Zod contracts and runbooks for onboarding a factory plant.
