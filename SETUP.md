# Setup

## Requirements
Node.js 20 or newer, and XAMPP (MySQL/MariaDB 10.4+) or MySQL 8.

## 1. XAMPP
Open the XAMPP Control Panel and start **MySQL** (Apache is needed only for phpMyAdmin).
Defaults: host `127.0.0.1`, port `3306`, user `root`, empty password. Use these for local work only.

## 2. Install and configure
```bash
npm run setup                          # installs backend and frontend
cp backend/.env.example backend/.env   # Windows: copy backend\.env.example backend\.env
```
In `backend/.env`, check the `DB_*` values and set `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD`
(12-72 characters, letters and numbers).
For the real AI Safety Assistant, create a key in the [OpenAI API platform](https://platform.openai.com/api-keys)
and set `OPENAI_API_KEY` in `backend/.env`. Keep the key on the server;
never put it in frontend code or share it in chat. Without it, the assistant reports that it is not
configured rather than returning a pretend answer. AI use may incur provider API charges.
The local database's `sos_contact_number` field is the hackathon demo dial target for active countries;
manage it in Admin → Countries. Production hides demo contacts and requires a verified official number.

## 3. Database and first administrator
```bash
npm run db:init       # creates the database, tables and reference data
npm run seed:admin    # creates the first super administrator, only if none exists
```
Then delete `ADMIN_PASSWORD` from `.env`. There is no public registration.
phpMyAdmin alternative: create database `nora` (utf8mb4), import `schema.sql`, then `seed.sql`.

The SOS report option is off until the user explicitly opts in for that report. The separate
anonymous User Activity setting is disabled by default. Emergency Cases is a demonstration
case-management screen only; it is not monitored and does not notify an institution or emergency
service. Do not use it as a real response channel.

## 4. Run (two terminals)
```bash
npm run dev:api   # http://localhost:4000
npm run dev:web   # http://localhost:5173  and  http://localhost:5173/admin.html
```

## 5. Tests
`npm test`

## Production build
```bash
npm run build    # frontend/dist
npm start        # Express serves the API and frontend/dist on port 4000
```
Restart the API after the first build. For a local look at the build, keep `NODE_ENV=development`
and open http://localhost:4000.

## Installing the PWA
The service worker needs a built app (not the 5173 dev server) on `localhost` or HTTPS.
- Android/Chrome: menu → *Install app* or *Add to Home screen*.
- iPhone/Safari: Share → *Add to Home Screen*.

It installs as "Calculator". Open it once online so it can be cached. Set up contacts **in the same
installed app** you will use: an installed app and the browser may keep separate storage.
Emergency numbers work offline only after they were loaded once.

**Phones:** `http://192.168.x.x` is not enough, because browsers require HTTPS for location, sharing
and the service worker. Use an HTTPS deployment or HTTPS tunnel, and add that origin to `CORS_ORIGINS`.

## Deployment
1. Host Node behind HTTPS (required: production session cookies are `Secure`).
2. Set `NODE_ENV=production`, `CORS_ORIGINS=https://your.domain`, `TRUST_PROXY=1` behind one proxy.
3. Use a dedicated MySQL user with a password (the API refuses `root` in production). Run `db:init`
   with an account that can create tables, then grant the app user only
   `SELECT, INSERT, UPDATE, DELETE` on the `nora` database.
4. Back up the database. Keep web-server access logs minimal, since search text appears in URLs.
5. Consider IP-restricting `/admin.html` and `/api/auth/*`. Two-factor login is not implemented.

## Checklist on your real stack (do this before presenting)
- [ ] `npm run setup`, `npm test` and `npm run build` finish without errors
- [ ] `db:init` and `seed:admin` succeed on MySQL; admin login and logout work
- [ ] Demo 3, then Demo 1, then Demo 2 work (below)
- [ ] Verification dates and times are correct
- [ ] 11 wrong logins within 15 minutes are rate-limited
- [ ] No Content Security Policy errors in the browser console on the built app
- [ ] On real Android and iPhone: long press on several keys, ringtone, dialer, SMS, share sheet, location

## Hackathon demonstration (test data only)
Name test items clearly, e.g. "DEMO Organisation (test data)", use `https://example.test` and
non-working numbers. Use a separate demo database, and **never** publish demo items in a real deployment.
Never dial an emergency number or send a real alert. Use a test contact, and cancel at the dialer.
Run Demo 3 first so that Demo 1 has data.

**Demo 3, admin:** sign in → Organizations → Add (name, country, test phone, category, Albanian
description) → save → Edit and add a source URL → Verify with a note → Publish → open `/` and find it.
To show services: add one with status *published*, then verify and publish the organization again
(this demonstrates the re-review rule).

**Demo 1, support:** calculate something → hold `7` → Information and Support → search → open the details.

**Demo 2, emergency:** first add a test contact (preparation) → quick exit → hold `=` → SOS → the big
SOS button → *Get location* (to show fake coordinates use Chrome DevTools → Sensors) → show the message
and its status → show the contact call button → back → Fake Call → Answer → show the timer → End.
