# Gemini Velan OTT

A fresh VELAN TV OTT application built from a clean repository.

## Stack
- React + TypeScript + Vite
- Supabase Auth, Postgres, Row Level Security, Storage and Edge Functions
- Mobile-first responsive interface

## Local setup
1. Install Node.js 22 or later.
2. Copy .env.example to .env.local.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.
4. Run npm install.
5. Run npm run dev.

## Homepage contract
The homepage contains exactly four sections:
1. Admin-managed 16:9 hero media. Image files render as images; video files render in a video player.
2. Admin-managed 16:9 banner.
3. Exactly six square programme cards. Desktop: 3 columns. Mobile: 2 columns. Admin can edit titles, images, destinations, publish state and ordering.
4. About Us.

No additional homepage sections. Application forms and chatbot belong on separate routes.

## Current routes
- / — Homepage
- /admin — Admin sign-in and homepage content controls
- /page.html?slot=1..6 — Programme destination page shell
- /apply?form=general — Published dynamic form renderer
- /chatbot — Tamil FAQ chatbot

## Supabase setup
The dedicated Supabase project is Gemini Velan OTT (Mumbai region). The project URL and publishable key belong in local/deployment environment variables only.

Review and apply migrations in order:
1. supabase/migrations/20261210090000_initial_schema.sql
2. supabase/migrations/20261210091000_storage_policies.sql
3. supabase/migrations/20261210092000_ott_catalogue.sql

These migration files are committed but have not been applied to the database. Apply only to the new Gemini Velan OTT project after review.

Deploy the public form Edge Function from supabase/functions/submit-form. Its config disables gateway JWT verification because it validates the publishable API key in code. Set the ALLOWED_ORIGINS Edge Function secret to the exact deployed website origin(s), comma-separated. It uses the server-only Supabase secret key through Supabase's Edge Function context; no secret key belongs in the browser.

## Admin security
Admin access is determined only by the trusted JWT app_metadata.role === ott_admin claim. Never authorize using user_metadata. Set this claim through a trusted server-side/admin process, then refresh the user's session. Database writes are also protected by RLS.

## Security and verification
- The browser uses only the Supabase publishable key.
- Service/secret keys, Google OAuth secrets and refresh tokens must never be committed or exposed to the browser.
- Form payloads are size-limited and server-validated; submissions use an idempotency key.
- GitHub Actions runs TypeScript checks, a production build and npm audit on pushes.
- Current CI build and dependency audit passed with zero reported npm advisories.

## Not yet production-ready
The advanced drag-and-drop visual page builder, full programme/episode CMS screens, font management UI, Google Sheets OAuth sync, persistent rate limiting/CAPTCHA, and end-to-end browser tests still need implementation. Do not deploy or apply migrations until these are completed and reviewed.

## Deployment
No hosting deployment is configured yet. Preview and test before production deployment.
