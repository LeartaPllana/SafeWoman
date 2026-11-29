# SHEild

**One Calculator. Multiple Hidden Access Points. Two Safety Solutions. More Ways to Stay Safe.**

A discreet women's safety PWA that opens as an ordinary calculator, with an admin dashboard,
an Express REST API and a MySQL database. Built for the SheSafe Online Regional Hackathon.

## Parts
| Part | Where | Notes |
|---|---|---|
| Calculator | `/` | Own parser with precedence and pocket-calculator percent; no `eval` |
| Safety app | behind a 1.5 s long press | SOS Emergency, AI Safety Assistant, Fake Call, Anonymous Community |
| Admin dashboard | `/admin.html` | 14 modules, three roles; case management and community moderation are demonstrations |
| API + database | `backend/` | MVC, prepared statements, server-side sessions |

**Opening NORA:** hold any of `0-9 + − × ÷ = .` for about 1.5 s. The keys, duration and an optional
code (type 4-8 digits, then `=`) are set in advance under *Hidden access*. `C`, delete and `%` never trigger.
**Leaving:** the quick-exit button or `Esc`. NORA also locks after 60 s in the background.

## Project structure
```
backend/   database/ (schema.sql, seed.sql)  scripts/  tests/
           src/ config, middleware, models, controllers, routes, utils   (views = JSON)
frontend/  public/ (manifest, service worker, icons)  scripts/  tests/
           src/ calculator, private, admin, i18n, lib, styles
```

## Start
See [SETUP.md](SETUP.md). More: [DATABASE.md](DATABASE.md), [API.md](API.md), [PRIVACY.md](PRIVACY.md).

## Content rules
The seed contains **no organizations, phone numbers or emergency numbers**. It contains only
languages, 8 categories, 7 countries and one setting. The public app shows an item only when it is
**verified and published**. Verifying needs an official source URL and a written note. Changing public
content (including translations and services) withdraws the item until it is verified again.
A country's emergency number stays hidden until a reviewer verifies it against its source.
The local hackathon database configures the demo SOS contact on all seven active countries. It is not
an official emergency number; the app opens it in the dialer and the user confirms the call. Production
hides demo contacts and dials only verified official numbers.

The six "Quick safety instructions" are built into the app so they work offline. They do **not** go
through the dashboard. Have a qualified support organization review them.

## Testing status
- `npm test`: unit tests cover the calculator, privacy, API configuration, and request validation.
- `npm run build` succeeds for the calculator and admin entry points.
- Local MySQL schema initialization and admin login/session/logout have been checked.
- **Still to do:** keep Ollama running with qwen3:8b for local AI chat and report drafts. OpenAI API billing is not required for these text features. Optional voice input/output still uses the OpenAI API. Review translations with native speakers, curate and verify real organizations and emergency numbers, and test on Android and iOS phones.

The Emergency Cases page is a demonstration case-management system. It has no monitored staff or
connection to emergency responders. SOS opens the device dialer; it never reports that a call was
completed. Reports reach the dashboard only when the user opts in.

AI Safety chat and report summary drafts use the local Ollama Qwen3 model; NORA does not send this text to OpenAI or store private chat as a conversation. After an AI answer, the user may keep it private or create a report draft. Only a summary reviewed and explicitly submitted by the user appears in the reviewer-only AI Safety Reports dashboard. Optional
country and contact details are included only when the user chooses them. Submitted reports are a
demonstration workflow, not a monitored support service.

## Known limitations
- A PWA cannot work on a locked screen, with the browser closed, or over other apps.
- Fake Call is a simulation. Sound depends on volume, silent mode and autoplay rules; iOS has no web vibration.
  The ringtone is generated, not the phone's own, and the screen does not copy any phone's dialer exactly.
  Audio starts only after an explicit tap. Optional microphone clips are sent to the configured AI provider
  for transcription and not stored by NORA; without `OPENAI_API_KEY`, the on-screen scripted fallback remains.
  A 5/10 s delay can be late if the screen turns off.
- Browsers cannot tell whether a call was placed or a message sent. The "this device may not call"
  warning is a guess based on the browser's identification.
- Hidden access is **not** invisibility. The JavaScript contains the private interface and its text, so
  anyone inspecting the site can find it. See PRIVACY.md.
- `bcryptjs` is used: the bcrypt algorithm in pure JavaScript, so Windows/XAMPP needs no compiler.
- No lockfile is included. It is created by your first `npm install`; commit it.
- Albanian, Macedonian and BCMS (Latin script) texts were written by an AI and **need native-speaker review**.
  Dashboard technical codes (activity actions, roles in the database) are not translated.
