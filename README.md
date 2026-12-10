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

## Supabase project
Dedicated project: Gemini Velan OTT (Mumbai, ap-south-1).
Project URL: https://vstveorpbgwvugezstvm.supabase.co
Use the Supabase publishable key only in browser/deployment variables. Never expose a service-role or secret key.

## Database status
The following migrations have been applied successfully to the new Gemini Velan OTT project:
1. 20261210090000_initial_schema.sql
2. 20261210091000_storage_policies.sql
3. 20261210092000_ott_catalogue.sql
4. 20261210093000_security_hardening.sql

Verified public tables include home media, six homepage slots, pages, FAQs, form definitions/submissions, fonts, content versions, categories, programmes, episodes and watch progress. RLS is enabled. The admin-check function pins an empty search_path.

## Edge Function and form security
The public form Edge Function source is at supabase/functions/submit-form. It is not deployed yet. Before deployment, set ALLOWED_ORIGINS to the exact preview/production website origins in Supabase Edge Function secrets. It validates the publishable API key in code and uses server-side Supabase context for insertion. Do not put secret keys in frontend code.

## Admin security
Admin access is determined only by the trusted JWT app_metadata.role === ott_admin claim. Never authorize using user_metadata. Assign this claim only through a trusted server-side/admin process, then refresh the user's session. Database writes are also protected by RLS.

## Security and verification
- Browser configuration uses the Supabase publishable key only.
- Form payloads are size-limited and server-validated; submissions use an idempotency key.
- GitHub Actions runs TypeScript checks, a production build and npm audit on pushes.
- Latest verified CI: typecheck passed, Vite production build passed, npm audit reported zero vulnerabilities.
- Supabase security advisor returned no current security lint findings after hardening.
- Performance advisor still reports non-blocking multiple-permissive-policy notices for authenticated SELECT queries; these are optimization warnings, not failed security checks.

## Remaining before a public launch
- Hosting GitHub connection and preview deployment.
- Deployment environment variables and exact ALLOWED_ORIGINS secret.
- Admin user bootstrap with trusted app_metadata.role = ott_admin.
- Deploy and test the submit-form Edge Function.
- Full programme/episode CMS screens, advanced drag-and-drop visual builder, font management UI, Google Sheets OAuth sync, persistent rate limiting/CAPTCHA and end-to-end browser tests.
- Real media, programme and FAQ content must be supplied by the site owner.

## Deployment
Preview must be built and tested before production. No production deployment has been made.
