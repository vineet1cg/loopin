# Startup Ideation & Technical Context (`/doc`)

This directory captures the candidate brainstorm, market pressure-testing, deep-dive thesis, and production-ready React Native technical blueprint alongside the finalized **LoopIn** submission build.

## Documents

1. **[01-candidates-comparison.md](./01-candidates-comparison.md)** — Four concrete, underserved India-specific startup candidates where a React Native mobile app beats desktop web, WhatsApp, and paper, evaluated honestly on MVP scope, market ceiling, and failure modes.
2. **[02-winning-thesis-msme-jobwork.md](./02-winning-thesis-msme-jobwork.md)** — Deep dive on the strongest candidate (**MSME Job-Work "Gate-to-Tally" Challan, Scrap & ITC-04 Network**): why now, path from narrow wedge to a large B2B network + fintech business, and an actionable Week-1 validation plan before writing production code.
3. **[03-react-native-production-architecture.md](./03-react-native-production-architecture.md)** — Concrete technical architecture for shipping a production-grade React Native MVP (offline-first SQLite + append-only sync, budget Android constraints, camera/OCR/vernacular voice APIs, phone OTP + GSTIN auth, Tally/ITC-04 exports, testing, and observability).
4. **[04-submission-project-spec.md](./04-submission-project-spec.md)** — Finalized build & course submission spec for **LoopIn** (real-time React Native group/coordination chat with in-chat tasks, live polls, catch-up summary, offline SQLite cache, Render-hosted Node/Socket.IO/PostgreSQL backend, and EAS-built Android `.apk`).

## Active Build Target

- **Selected Submission Project:** **LoopIn** (Real-Time Group & Coordination Chat).
- **Finalized Decisions:** Payment/expense splitting skipped; backend configured for **Render** (`render.yaml` Blueprint); Android `.apk` configured for **EAS Build** (`apps/mobile/eas.json`).
- **Previous Startup Research:** Documents `01`–`03` preserve the broader India-specific YC startup exploration (with MSME Job-Work *ChallanFlow* as the primary startup thesis) for future reference.
- **Project Setup & Deployment Guide:** See the root [README.md](../README.md) for local development, testing, Render deployment, and EAS Android APK build instructions.
