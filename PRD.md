# Sentinel Swarm — Web Console & Backend Hardening PRD

## Goal
Upgrade Sentinel Swarm into a production-ready, zero-cloud bilingual (English + Hindi/Hinglish) Scam & Deepfake Voice Defense Console deployed on Vercel, with a hardened FastAPI backend.

## Atomic Checklist
- [x] Harden `api_server.py` (CORSMiddleware, safe exception handling, `try/finally` DB cleanup, env-gated MySQL with clean SQLite fallback)
- [x] Update `.gitignore` for `node_modules/`, `dist/`, `.vercel/`, `*.db`, `__pycache__/`, `.env*`
- [x] Verify Python syntax (`py_compile` on `api_server.py`, `orchestrator.py`, `audio_classifier.py`)
- [x] Scaffold `web/` (Vite + React 18 + TypeScript + Tailwind CSS, Developer Tool `#0D0D0D` / `#00FF87` / `#FF4365` / `#F59E0B` design system)
- [x] Implement 100% on-device bilingual NLP threat engine with 5 presets, inline trigger highlights, vector breakdown, India Cybercrime Defense Checklist
- [x] Implement live Web Audio API FFT spectrum canvas inspector (mic, file upload, natural vs synthetic vocoder synth demos) with real derived metrics
- [x] Implement ExecuTorch INT8 Edge Architecture & Benchmark Deck with real repo artifact sizes
- [x] Implement Local Incident Ledger (`localStorage`) with search, filter, delete, clear, JSON/CSV evidence export
- [x] Run `npx tsc --noEmit` and `npm run build` cleanly
- [x] Run CodeRabbit review (CLI rate-limited 3/3 free tier; manual security & correctness audit completed)
- [x] Deploy `web/` to Vercel production (`sentinel-swarm-app` -> `https://sentinel-swarm-app.vercel.app`) and verify HTTP 200
- [x] Update `README.md`, commit, and push to `origin`
