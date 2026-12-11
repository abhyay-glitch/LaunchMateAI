# LaunchMate AI — Functional Starter

This upgrade preserves the existing homepage and CSS while adding a Supabase-backed authentication and workspace foundation.

## Added
- `auth.html` / `auth.js`: email-password sign-up, sign-in, reset request.
- `dashboard.html` / `dashboard-app.js`: protected workspace, inquiry and knowledge CRUD, generation history.
- `supabase-config.js`: public Supabase URL and publishable key placeholders.
- `supabase/schema.sql`: application tables, indexes, profile trigger, and RLS policies.
- `functions/api/ai.js`: authenticated Cloudflare Pages Function for an OpenAI-compatible AI endpoint.
- `app.css`: auth and workspace styles.

## Setup
Follow `DEPLOY-INSTRUCTIONS.txt` in order. The app is not production-ready until the Supabase SQL has been run, frontend config has been added, Cloudflare environment secrets have been set for AI, and end-to-end tests pass.
