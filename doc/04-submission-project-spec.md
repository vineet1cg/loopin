# Submission Project Spec: LoopIn (Real-Time Group & Coordination Chat)

**Project Name:** LoopIn  
**Goal:** A complete, production-grade React Native mobile application + full Node.js/PostgreSQL backend built for course submission (GitHub source code + Render cloud backend + EAS-built installable Android `.apk`).

---

## 1. Alignment with Submission Guidelines

| Requirement | Implementation Plan |
| :--- | :--- |
| **React Native Frontend** | Expo (SDK 58 + Prebuild / CNG) + TypeScript + Expo Router + offline SQLite cache/outbox + camera/audio + Socket.IO client |
| **Complete Backend** | Node.js + Express + TypeScript + **Socket.IO** + PostgreSQL + Prisma ORM + JWT Auth + media upload + Jest/Supertest tests |
| **Backend Hosting** | **Render** (`render.yaml` Blueprint for Web Service + managed PostgreSQL, automatic `prisma db push` on boot) |
| **Production Authentication** | Real user registration & login with `bcryptjs` password hashing, short-lived JWT access tokens (`15m`), opaque SHA-256 hashed refresh tokens with rotation & reuse-detection revocation, and auth rate limiting |
| **Fully Functional End-to-End** | Multi-user sign-up & login, live 1-on-1 & group chat, polls, tasks, catch-up summary, and voice/photo sharing |
| **GitHub Repository** | Separate root Expo app (`/src`, `/assets`, `/app.json`, `/eas.json`) + standalone `/backend` (`/prisma`, `/src`, `/package.json`) + `/doc`, `render.yaml`, and `docker-compose.yml` |
| **Installable Android APK** | Built via **EAS Build** (`eas.json` `preview` profile producing an installable `.apk`) so evaluators can install directly without Expo Go |

---

## 2. Core & Differentiated Feature Set

### A. Real-Time Messaging (Table Stakes Built Right)
* **1-on-1 & Group Chats:** Instant delivery over WebSockets (Socket.IO) with optimistic UI updates.
* **Presence & Receipts:** Live typing indicators (`Alice is typing...`), online/last-seen status, and `Pending → Sent → Read` message receipts.
* **Rich Chat UX:** Swipe/tap reply-quote, emoji reactions, message edit/delete, unread badges, and search across messages.
* **Voice Notes & Photos:** Record compressed audio messages (`expo-audio`) with inline playback, plus camera/gallery image sharing (`expo-image-picker` + `expo-image-manipulator`).
* **Offline-First SQLite Cache (`expo-sqlite`):** Chats and recent history load instantaneously offline. Outgoing messages created offline write to a local `sync_outbox` queue (marked `Pending`) and flush automatically on reconnect.

### B. In-Chat "Action Cards" (What Separates LoopIn from a Basic Clone)
1. **Message-to-Task Card:**
   * Long-press any message → **"Turn into Task"** → creates a structured task card (`Open → In Progress → Done`) with assignee and optional due date, visible both inline in chat, in the conversation Tasks view, and in the global **Tasks** tab.
2. **Live In-Chat Polls:**
   * Create multi-option polls (single-choice or multi-select) with instant real-time vote bars synced across connected clients.
3. **"Catch Up" Unread Summary:**
   * Button on busy group chats that summarizes unread highlights/decisions, open tasks, and active polls cleanly in one modal (deterministic structured extraction out of the box—no external paid AI key required for grading).

*(Note: Expense/payment splitting was intentionally excluded from scope per finalized product decision.)*

---

## 3. Technical Architecture

### Repo Layout
```text
/
├── src/                 # Expo Router screens (src/app/), components, context, lib, shared DTOs, theme, tests
├── assets/              # App icons & splash assets
├── backend/             # Standalone Node.js + Express + Socket.IO + Prisma + PostgreSQL + Jest
├── app.json             # Expo SDK 58 config
├── eas.json             # EAS Build config (.apk)
├── render.yaml          # Render Blueprint (PostgreSQL + backend Web Service)
├── docker-compose.yml   # Local PostgreSQL + backend startup
└── doc/                 # Project specs & startup research context
```

### Key Backend Data Models (PostgreSQL + Prisma)
* `User` (`id`, `name`, `email`, `passwordHash`, `avatarColor`, `avatarUrl`, `bio`, `lastSeenAt`)
* `RefreshToken` (`id`, `userId`, `tokenHash`, `expiresAt`, `revokedAt`, `createdAt`)
* `Conversation` (`id`, `type` [`DIRECT | GROUP`], `title`, `description`, `createdById`)
* `ConversationMember` (`conversationId`, `userId`, `role` [`ADMIN | MEMBER`], `lastReadAt`)
* `Message` (`id`, `conversationId`, `senderId`, `clientTempId` [idempotency], `type` [`TEXT | IMAGE | AUDIO | POLL | TASK`], `body`, `mediaUrl`, `mediaMimeType`, `mediaDurationMs`, `replyToId`, `editedAt`, `deletedAt`, `createdAt`)
* `MessageReaction` (`messageId`, `userId`, `emoji`)
* `Poll`, `PollOption`, & `PollVote`
* `TaskItem` (`id`, `conversationId`, `sourceMessageId`, `messageId`, `title`, `description`, `assigneeId`, `status`, `dueAt`)

### API & Real-Time Surface (`/api/v1`)
* `GET /health` (Render health check + DB connectivity probe)
* `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` (rotation + reuse detection), `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/change-password`, `GET /auth/me`, `PATCH /auth/me`
* `GET /users` (member search)
* `GET /conversations`, `POST /conversations` (DM or Group), `GET /conversations/:id`, `POST /conversations/:id/members`
* `GET /conversations/:id/messages` (cursor pagination + search), `POST /conversations/:id/messages` (REST fallback + idempotent `clientTempId`), `POST /conversations/:id/read`
* `PATCH /messages/:id`, `DELETE /messages/:id`, `POST /messages/:id/reactions`
* `POST /uploads` (authenticated multipart upload for images/audio)
* `POST /conversations/:id/polls/:msgId/vote`, `GET /conversations/:id/tasks`, `POST /conversations/:id/tasks`, `PATCH /tasks/:id`
* `GET /conversations/:id/catchup` (structured unread summary)
* **Socket.IO Events:** `conversation:join`, `conversation:leave`, `message:send`, `message:new`, `message:updated`, `message:deleted`, `message:reaction`, `message:read`, `typing:start`, `typing:stop`, `typing:update`, `presence:update`, `conversation:new`, `card:updated`

### Mobile Production Guardrails & Design System
* **Apple Minimal UI System (`src/theme/tokens.ts`):** Bright `#FFFFFF` surfaces, crisp `#1D1D1F` typography, `#6E6E73` muted metadata, flat `1px` `#E5E7EB` borders (no heavy shadows or gradients), pill buttons (`rounded.full`), modest `8px` card radii, and electric blue `#0071E3` primary accents.
* Secure JWT storage via `expo-secure-store`.
* Configurable/env-driven API Base URL (`EXPO_PUBLIC_API_URL` baked into the EAS APK build for the deployed Render HTTPS URL, plus a Server Connection setting on the login/profile screens with a live `/health` tester for local/cloud switching).
* Unit & component tests (Jest + RNTL) + API/Socket integration tests (Jest + Supertest).
