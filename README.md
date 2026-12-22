# Couch Cup

**South Africa's free online gaming tournament — run almost entirely by software.**

Players sign up, get drawn into a bracket, and are then handed to an automated system that pairs them with an opponent, negotiates a match time out of both players' availability, opens a scoring window, resolves the result, and advances the bracket — sending the right email at each step. A tournament runs to completion with very little human involvement.

Season 1 (EA FC, 1v1, free entry) ran start to finish on this system and completed in July 2026.

**Live:** [couchcup.co.za](https://www.couchcup.co.za) · Designed, built and operated solo — product, engine, email, infrastructure and the tournaments themselves.

---

## See it in action

Real pages and emails from the app, shown with made-up players and results.

**1. Each player says when they're free.** They get a private link by email. No account, no password.

<img src="docs/screenshots/availability.png" alt="Availability page where a player enters the times they can play" width="420">

**2. If their times don't overlap, the system suggests the closest slot.** If neither player replies within 24 hours, it's confirmed automatically.

<img src="docs/screenshots/proposal-email.png" alt="Email proposing a match time with confirm and decline buttons" width="420">

**3. Both players get their match details.** The email covers who, when and what to do next, plus a link to submit the score (email shortened here).

<img src="docs/screenshots/confirmation-email.png" alt="Match confirmation email showing opponent, time and instructions" width="420">

**4. Winners move forward and the bracket updates.** A player who misses the deadline gives their opponent a walkover.

<img src="docs/screenshots/bracket.png" alt="Tournament bracket showing results, a walkover and upcoming match times" width="860">

---

## Why this is interesting

The signup form is the boring part. The interesting part is everything that happens after the bracket is drawn.

Running a knockout tournament for people scattered across a country, none of whom are in the same room and all of whom have jobs, turns out to be mostly a **scheduling and deadline problem**. Two strangers have to agree a time, both have to show up, both have to report a result — and if either fails at any of that, the tournament still has to advance on schedule.

So the system is built around deadlines that always resolve, rather than around the happy path:

- **Availability negotiation** — both players submit time windows. If they overlap, the match schedules itself. If they don't, the system proposes the closest workable slot and asks both to confirm. If someone declines, it schedules inside the more-available player's window.
- **Every window has an expiry, and every expiry has a defined outcome.** Miss the scheduling deadline and your opponent advances by walkover. Both miss it and the best-performing loser from the previous round is promoted into the slot instead. Miss the scoring deadline and whoever *did* report wins. Nobody reports and, again, a loser is promoted. A missed deadline never leaves the bracket stuck.
- **Disagreements are handled explicitly** — both players reporting the same draw triggers an automatic rematch with fresh tokens; both claiming victory flags an admin review rather than guessing.
- **A single 15-minute heartbeat** drives all of it, holding a database lock so overlapping runs can't double-process a match.

The email system exists to serve that engine: 33 distinct transactional emails, each carrying single-use expiring tokens so a player can act straight from their inbox. There are no player accounts and no passwords anywhere in the system.

---

## Stack

**Web** — Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
**Database** — Supabase (Postgres)
**Scheduling** — `pg_cron` + `pg_net` inside Postgres, calling back into the app over HTTP
**Email** — AWS SES, with Resend as fallback
**Hosting** — Vercel
**Bot** — Node.js, discord.js v14

---

## Repository layout

| Directory | Status | What it is |
|---|---|---|
| `site3/` | **live** | The current application — couchcup.co.za. Everything below refers to this. |
| `bot/` | dormant | Discord bot for in-server tournament commands |

Inside `site3/`:

```
app/
  api/tournament/       The engine — advance, score, availability, proposal, forfeit
  availability/ proposal/ respond/ match/ forfeit/    Token-gated player flows
  players/ couchcupdashboard/ blog-admin/             Admin surfaces
lib/
  tournament-advance.ts  The heartbeat — every deadline check lives here
  bracket.ts             Bracket construction and projection
  email.ts               33 transactional email templates
  tokens.ts              Single-use expiring token generation
```

~13,700 lines of application TypeScript. This public repo is a cleaned snapshot; day-to-day development (460+ commits, earlier front-end iterations) lives in a private repo.

For the engine, the scheduling state machine, and the data model, see **[ARCHITECTURE.md](ARCHITECTURE.md)**.

---

## Running locally

Requires Node 20+.

```bash
git clone https://github.com/hugo-drummond/couch-cup.git
cd couch-cup/site3
npm install
cp .env.local.example .env.local
```

Minimum to boot:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_MANAGEMENT_TOKEN` | Management API token — **most queries run through this** |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key, used by the sponsors, analytics and upload paths |
| `DASHBOARD_KEY` | Admin access key. Unset means admin pages deny everything — they fail closed by design. |

Email (`AWS_*`, `RESEND_API_KEY`), Discord, Meta and Turnstile keys each gate one feature and can stay empty in development.

```bash
npm run dev        # http://localhost:3004
npm run typecheck  # also runs in CI on every push
```

If the bracket renders empty, check `SUPABASE_MANAGEMENT_TOKEN` first. A malformed value makes every query throw, and the routes catch and return empty rather than erroring — so the failure is completely silent. A trailing newline inside the value is enough to do it.

---

## Status

Season 1 ran from start to finish on this system and ended on 7 July 2026. The job that moves the tournament forward is switched off between seasons and back on when matches begin.

What I'd improve next is listed under [Known limitations](ARCHITECTURE.md#known-limitations).

---

## A note on the schema

Season 1 used a `participants` table; a later multi-season schema added `players` + `waitlist_entries`. Both exist, and some paths still read the older table. The `psn_id` → `gaming_id` rename that came with going multi-game is likewise only partly done.

Left deliberately as-is rather than half-migrated in a way that could break a live tournament mid-season.
