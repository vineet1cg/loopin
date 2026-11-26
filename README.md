# LoopIn — Real-Time Group & Coordination Chat

**LoopIn** is a production-ready React Native (Expo) mobile application and standalone Node.js/Socket.IO/PostgreSQL backend built for real-time 1-on-1 and group coordination—featuring production authentication (JWT access + rotating refresh tokens), offline-first SQLite caching & outbox sync, voice notes, photo sharing, live in-chat polls, message-to-task action cards, and deterministic unread "Catch Up" summaries.

---

## Key Features

### Production Security & Auth
- **Real User Accounts:** Email/password registration and login (`bcryptjs` cost-12 password hashing, minimum 8-character passwords).
- **Access + Refresh Token Rotation:** Short-lived JWT access tokens (`15m`) paired with 30-day opaque refresh tokens stored as SHA-256 hashes in PostgreSQL (`RefreshToken`). Refresh tokens rotate on every use, with automatic reuse-detection revocation if a rotated token is replayed.
- **Session Revocation & Rate Limiting:** Server-side `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/change-password` (revokes all active sessions), and `express-rate-limit` protection on auth endpoints.
- **Mobile Secure Storage:** Access & refresh tokens are stored in `expo-secure-store`, with transparent single-flight 401 refresh-and-retry in the mobile API client.

### Real-Time Messaging
- **1-on-1 DMs & Group Chats:** Instant WebSocket delivery over **Socket.IO** with optimistic updates and idempotent `clientTempId` deduplication.
- **Presence & Receipts:** Live online indicators, `"Alice is typing..."` status, and `Pending → Sent → Read` receipts.
- **Rich Chat Controls:** Reply-quote, emoji reactions, edit/delete own messages, unread badges, and in-chat message search.
- **Voice Notes & Photos:** Record compressed audio notes (`expo-audio`) with inline playback; share compressed camera/gallery photos (`expo-image-picker` + `expo-image-manipulator`).
- **Offline-First SQLite (`expo-sqlite`):** Chats and message history load instantly offline; messages sent offline queue in `sync_outbox` (`Pending`) and flush automatically upon reconnect.

### In-Chat Coordination Cards
- **Message-to-Task Cards:** Long-press any message → **Turn into task** → creates a structured task (`Open → In progress → Done`) with assignee tracking, visible inline in chat, in the chat's Tasks drawer, and in the global **Tasks** tab.
- **Live Polls:** Single-choice or multi-select polls with real-time vote counts and percentage bars synced across all connected clients.
- **"Catch Up" Unread Summary:** Summarizes unread highlights (decisions, questions, key updates), active polls with leading options, and open tasks cleanly in one modal.

### Design System
- Styled with the **Apple Minimal** design system ([tokens.ts](./src/theme/tokens.ts)): `#FFFFFF` surfaces, `#1D1D1F` primary text, `#6E6E73` muted copy, flat `1px` `#E5E7EB` borders, pill CTAs (`#0071E3`), and modest `8px` card radii.

---

## Project Structure

The Expo mobile app and Node.js backend are kept completely separate with independent `package.json` and `node_modules` directories:

```text
/
├── src/
│   ├── app/                 # Expo Router screens & layouts (_layout.tsx, (auth), (tabs), chat/[id], new-chat)
│   ├── components/          # Chat cards, modals, Apple Minimal UI components, and Expo starter components
│   ├── context/             # AuthContext, Socket.IO lifecycle, NetInfo & offline outbox flushing
│   ├── lib/                 # API client (single-flight refresh), SQLite cache/outbox, Socket.IO & config
│   ├── shared/              # Mobile DTO types, constants, and Socket.IO event contracts
│   ├── theme/               # Apple Minimal design tokens
│   └── __tests__/           # Jest + React Native Testing Library unit/component tests
├── assets/                  # App icons, adaptive icons, and splash assets
├── backend/                 # Standalone Express + Socket.IO + Prisma + PostgreSQL API
│   ├── prisma/              # PostgreSQL Prisma schema
│   ├── src/                 # API routes, Socket.IO server, services, shared Zod schemas & helpers, tests
│   └── package.json         # Independent backend dependencies & scripts
├── doc/                     # Specs and architecture notes
├── app.json                 # Expo SDK 58 configuration & native plugins
├── eas.json                 # EAS Build profiles (Android .apk)
├── render.yaml              # Render Blueprint (PostgreSQL + backend Web Service)
├── docker-compose.yml       # Local PostgreSQL + backend container setup
└── package.json             # Independent Expo mobile app dependencies & scripts
```

---

## Deploying Backend on Render

This repository includes a ready-to-use [`render.yaml`](./render.yaml) Blueprint targeting `rootDir: backend`.

1. Push this repository to **GitHub**.
2. Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
3. Connect your GitHub repository. Render reads `render.yaml` and provisions:
   - `loopin-db` (managed PostgreSQL database)
   - `loopin-api` (Node Web Service built from `backend/` with `/health` check and automatic `prisma db push` on boot)
4. Once deployed, copy your Render service URL (for example `https://loopin-api.onrender.com`) and verify `https://loopin-api.onrender.com/health` returns `{"ok":true,"status":"healthy","db":"connected"}`.

---

## Building the Android `.apk` with EAS

[`eas.json`](./eas.json) at the repository root is pre-configured with `preview` and `production` profiles that output an installable Android `.apk` (`"buildType": "apk"`).

1. Update `EXPO_PUBLIC_API_URL` in [`eas.json`](./eas.json) to your live Render HTTPS URL (e.g. `https://your-service.onrender.com`).
2. Authenticate and initialize EAS from the repository root:
   ```bash
   npx eas-cli login
   npx eas-cli init
   ```
3. Build the installable Android APK:
   ```bash
   npx eas-cli build -p android --profile preview
   ```
4. Download the `.apk` from the EAS build link and install it directly on any Android device.
   > **Tip:** Users/evaluators can also switch backend URLs at runtime via **Server connection settings** on the Login or Profile screen without rebuilding the APK.

---

## Local Development

### Prerequisites
- Node.js `>= 20`
- PostgreSQL running locally (or `docker compose up`)

### 1. Start the Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
npx prisma generate --schema=prisma/schema.prisma
npx prisma db push --schema=prisma/schema.prisma
npm run dev
```

### 2. Start the Expo Mobile App (root `/`)
```bash
# From repository root
npm install
npx expo start
```

Create two real accounts via the **Create account** flow on the mobile app (or `POST /api/v1/auth/register`) to test live 1-on-1 and group messaging.

---

## Running Tests & Typechecks

```bash
# Mobile app (from repository root)
npm run typecheck
npm test
npx expo-doctor

# Backend unit + PostgreSQL integration tests (from backend/)
cd backend
npm run typecheck
npm run build
DATABASE_URL="postgresql://postgres@localhost:5432/loopin_test?schema=public" NODE_ENV=test npm test
```

---

## API Surface (`/api/v1`)

- **Health:** `GET /health`
- **Auth (Rate-Limited):** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/change-password`, `GET /auth/me`, `PATCH /auth/me`
- **Users:** `GET /users?q=`
- **Conversations:** `GET /conversations`, `POST /conversations`, `GET /conversations/:id`, `POST /conversations/:id/members`
- **Messages:** `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `POST /conversations/:id/read`, `PATCH /messages/:id`, `DELETE /messages/:id`, `POST /messages/:id/reactions`
- **Polls & Tasks:** `POST /conversations/:id/polls/:messageId/vote`, `GET /conversations/:id/tasks`, `POST /conversations/:id/tasks`, `GET /tasks`, `PATCH /tasks/:id`
- **Catch-Up:** `GET /conversations/:id/catchup`
- **Media Uploads:** `POST /uploads` (multipart field `file`, max 10 MB image/audio)
- **Socket.IO Events:** `conversation:join`, `conversation:leave`, `message:send`, `message:new`, `message:updated`, `message:deleted`, `message:reaction`, `message:read`, `typing:start`, `typing:stop`, `typing:update`, `presence:update`, `conversation:new`, `card:updated`
