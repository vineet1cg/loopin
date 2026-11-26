# LoopIn — Real-Time Group & Coordination Chat

**LoopIn** is a production-ready React Native (Expo) mobile application and Node.js/Socket.IO/PostgreSQL backend built for real-time 1-on-1 and group coordination—featuring production authentication (JWT access + rotating refresh tokens), offline-first SQLite caching & outbox sync, voice notes, photo sharing, live in-chat polls, message-to-task action cards, and deterministic unread "Catch Up" summaries.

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
- Styled with the **Apple Minimal** design system ([tokens.ts](./apps/mobile/src/theme/tokens.ts)): `#FFFFFF` surfaces, `#1D1D1F` primary text, `#6E6E73` muted copy, flat `1px` `#E5E7EB` borders, pill CTAs (`#0071E3`), and modest `8px` card radii.

---

## Monorepo Structure

```text
/
├── apps/
│   ├── api/                 # Express + Socket.IO + Prisma + PostgreSQL + Jest/Supertest
│   └── mobile/              # React Native (Expo SDK 58 + Expo Router + SQLite + EAS)
├── packages/
│   └── shared/              # @loopin/shared: Zod schemas, DTO types, Socket events, helpers
├── doc/                     # Specs and architecture notes
├── render.yaml              # Render Blueprint (PostgreSQL + API Web Service)
├── docker-compose.yml       # Local PostgreSQL + API option
└── package.json             # npm workspaces root
```

---

## Deploying Backend on Render

This repository includes a ready-to-use [`render.yaml`](./render.yaml) Blueprint.

1. Push this repository to **GitHub**.
2. Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
3. Connect your GitHub repository. Render reads `render.yaml` and provisions:
   - `loopin-db` (managed PostgreSQL database)
   - `loopin-api` (Node Web Service with `/health` check and automatic `prisma db push` on boot)
4. Once deployed, copy your Render service URL (for example `https://loopin-api.onrender.com`) and verify `https://loopin-api.onrender.com/health` returns `{"ok":true,"status":"healthy","db":"connected"}`.

---

## Building the Android `.apk` with EAS

[`apps/mobile/eas.json`](./apps/mobile/eas.json) is pre-configured with `preview` and `production` profiles that output an installable Android `.apk` (`"buildType": "apk"`).

1. Update `EXPO_PUBLIC_API_URL` in [`apps/mobile/eas.json`](./apps/mobile/eas.json) to your live Render HTTPS URL (e.g. `https://your-service.onrender.com`).
2. Authenticate and initialize EAS inside `apps/mobile`:
   ```bash
   cd apps/mobile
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

### Setup & Run
```bash
# 1. Install all workspace dependencies
npm install

# 2. Build shared package & generate Prisma client
npm run build:shared
npx prisma generate --schema=apps/api/prisma/schema.prisma

# 3. Configure apps/api/.env (copy from apps/api/.env.example)
cp apps/api/.env.example apps/api/.env

# 4. Push database schema
npx prisma db push --schema=apps/api/prisma/schema.prisma

# 5. Start API server (http://localhost:4000)
npm run dev:api

# 6. In another terminal, start Expo mobile app
npm run dev:mobile
```

> **Monorepo Note:** Always start Expo via `npm run dev:mobile` (or `npm start`, `npm run android`, `npx expo start apps/mobile`, or `cd apps/mobile && npx expo start`). Running bare `npx expo start` from the repository root causes Expo CLI to treat the monorepo root (which has no `main` entry or `app.json`) as the project root and fall back to `node_modules/expo/AppEntry.js` looking for `../../App`.

Create two real accounts via the **Create account** flow on the mobile app (or `POST /api/v1/auth/register`) to test live 1-on-1 and group messaging.

---

## Running Tests & Typechecks

```bash
# Typecheck all workspaces (@loopin/shared, @loopin/api, @loopin/mobile)
npm run typecheck

# Run shared unit tests + mobile RNTL component tests
npm run test:shared
npm run test:mobile

# Run API + Socket.IO integration tests against PostgreSQL
DATABASE_URL="postgresql://postgres@localhost:5432/loopin_test?schema=public" NODE_ENV=test npm run test:api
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
