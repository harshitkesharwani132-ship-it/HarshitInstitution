# Harshit Institution

Coaching institute management website (Next.js, React, TypeScript, Tailwind CSS, Lucide).

## Run

    npm install
    npm run dev      # http://localhost:3000
    npm run build && npm start

Routes: `/`, `/parent/login`, `/student/login`, `/teacher/login`, `/forgot-password`, `/reset-password`,
the protected placeholders `/parent/dashboard`, `/student/dashboard`, and the teacher area `/teacher/dashboard`, `/teacher/batches`, `/teacher/students`, `/teacher/attendance`, `/teacher/study-materials`.

## Authentication

Supabase Auth with institute ID + password. Base setup: [docs/AUTH_SETUP.md](docs/AUTH_SETUP.md). ID mapping, owner setup, teacher management and password reset: [docs/ID_LOGIN.md](docs/ID_LOGIN.md). Database schema, access rules and RLS tests: [docs/DATABASE.md](docs/DATABASE.md). Owner area: `/teacher/owner` (login at `/teacher/owner/login`). Teacher dashboard, owner setup and test checklist: [docs/TEACHER_DASHBOARD.md](docs/TEACHER_DASHBOARD.md). Batch management: [docs/BATCH_MANAGEMENT.md](docs/BATCH_MANAGEMENT.md) (`/teacher/batches`, `/teacher/owner/batches`). Students and parents: [docs/STUDENT_PARENT_MANAGEMENT.md](docs/STUDENT_PARENT_MANAGEMENT.md) (`/teacher/students`, `/teacher/owner/students`).
Copy `.env.example` to `.env.local` first.

## Structure

    src/app                 routes, layout, loading / error / not-found
    src/components/ui       Button, Card, Input, IconTile, Logo, Spinner, StateMessage
    src/components/layout   SiteHeader, SiteFooter, PortalSidebar (for future dashboards)
    src/components/home     RoleCard
    src/components/auth     LoginLayout, LoginForm, SignOutButton, PortalPage, reset-password forms
    src/config              site.ts, roles.ts (single source of truth for the three portals)
    src/lib                 cn helper, supabase/ (client, server, middleware), auth/access.ts
    supabase/migrations     SQL migrations (profiles + RLS)

Design tokens (forest green, ivory, sage, brass, shadows, font) live in tailwind.config.ts. Use token names, never raw hex.
