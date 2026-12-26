# PlaySlot

Sports venue booking: find a venue, pick a court and an hour, book it, cancel it. Includes an admin area.

**Live demo:** https://playslot-k6jx.onrender.com (free hosting, so the first load after a quiet spell can take about a minute).

[![Tests](https://github.com/AishRH/hudle-assignment/actions/workflows/test.yml/badge.svg)](https://github.com/AishRH/hudle-assignment/actions/workflows/test.yml)

React, Vite, Tailwind, TanStack Query / Express, Zod, Prisma / PostgreSQL.

## Admin panel

Log in with an admin account and an **Admin** link appears in the header (or open `/admin`).
For the live demo, the admin login is shared with reviewers in the submission, not published here.

## Run it

    docker compose up --build

Open http://localhost:3000. Local demo accounts:

| Role | Email | Password |
|---|---|---|
| Admin | admin@playslot.test | admin-demo-123 |
| Player | player@playslot.test | player-demo-123 |

The app applies database migrations and adds demo venues, with 14 days of slots, on every start.
Existing data and bookings are left alone.

## Develop

    docker compose up -d db

First create `api/.env` (Git ignores it):

    DATABASE_URL=postgresql://postgres:postgres@localhost:5433/venues
    SESSION_SECRET=any-long-random-string

Add `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_EMAIL` and `DEMO_PASSWORD` if you want the seed to create accounts.

    cd api
    npm install
    npm run db:generate
    npx prisma migrate deploy
    npm run db:seed
    npm run dev          # API on port 4000

    cd web               # second terminal
    npm install
    npm run dev          # UI on port 3000, proxies /api

## Tests

    docker compose up -d db
    cd api && npm test

They run through the HTTP API against a separate `venues_test` database, including ten people booking
the same slot at once (one succeeds, nine get 409).

## How double booking is prevented

Booking runs in a transaction that locks the slot row (`SELECT ... FOR UPDATE`), rechecks that it is
free and then inserts. A partial unique index allows only one confirmed booking per slot, as a second
guard. Cancelling and admin blocking take the same lock. Availability is computed, never stored.

## Deploy (Render + Neon)

Create a Render web service from this repo with the Docker runtime and health check path `/health`.
Set these environment variables:

- `DATABASE_URL` (Neon pooled connection string)
- `DATABASE_URL_UNPOOLED` (Neon direct connection string, used for migrations)
- `SESSION_SECRET` (a long random string)
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_EMAIL`, `DEMO_PASSWORD` (optional demo accounts)
- `BREVO_API_KEY`, `MAIL_FROM` (optional: new accounts must enter a code emailed to them; `MAIL_FROM` is a
  sender verified in Brevo)
- `GOOGLE_CLIENT_ID` (optional: "Sign in with Google"; add the site's address to the client's authorised
  JavaScript origins)

Without the optional mail settings, sign-up accepts any well-formed email address.

## Limits

No online payment (players pay at the venue). Failed logins are throttled per email.
