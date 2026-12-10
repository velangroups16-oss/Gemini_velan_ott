# Gemini Velan OTT

A fresh VELAN TV OTT application built from a clean repository.

## Stack
- React + TypeScript + Vite
- Supabase Auth, Postgres, Row Level Security and Storage
- Mobile-first responsive interface

## Local setup
1. Install Node.js 20 or later.
2. Copy .env.example to .env.local.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.
4. Run npm install.
5. Run npm run dev.

## Homepage contract
The homepage contains exactly four sections:
1. Admin-managed 16:9 hero media (image or video).
2. Admin-managed 16:9 banner.
3. Exactly six square programme cards (3 columns desktop, 2 columns mobile).
4. About Us.

No additional homepage sections. Application forms and chatbot belong on separate routes.

## Admin security
Admin access is determined only by the trusted JWT app_metadata.role === ott_admin claim. Never authorize using user_metadata. Database writes must also be protected by RLS. Do not put service-role keys, Google OAuth secrets, or refresh tokens in the browser.

## Database
The initial schema is in supabase/migrations. It has not been applied automatically. Review and apply it to the dedicated Gemini Velan OTT Supabase project only after verification.

## Deployment
No deployment is configured yet. Preview and test before production deployment.