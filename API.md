# REST API (base `/api`, JSON)
Success: `{ "data": ... }` (auth returns `{ "admin": ... }`; some actions `{ "ok": true }`).
Error: `{ "error": "code", "fields": {} }`.
Codes: 400, 401, 403, 404, 409 (rule or duplicate), 413, 422 (validation), 429, 500.

**Auth:** an HttpOnly, SameSite=Strict cookie holding a random token (only its hash is stored).
All non-GET requests need `X-Requested-With: nora-admin`.
**Roles:** E = editor, R = reviewer; super_admin may do everything. "staff" = any signed-in admin.
GET routes marked * are public and return only published, verified data; staff add `?scope=admin`.
`?lang=sq|mk|bcms` selects the content language (falls back to Albanian).

| Method and path | Access | Notes |
|---|---|---|
| POST /auth/login, /auth/logout; GET /auth/me | login limited to 10 per 15 min | |
| PUT /auth/password | staff | ends other sessions |
| GET /organizations*, /organizations/:id* | public | `q, country, category`; admin also `status` |
| POST /organizations, PUT /organizations/:id | E | `country_id, name, phone, email, website, address, source_url, internal_notes, category_ids, language_codes, translations` |
| DELETE /organizations/:id | E, R | archives |
| GET /services* | public | `organization` |
| POST /services, PUT/DELETE /services/:id | E | `organization_id, category_id, status, translations` |
| GET /countries*, /categories*, /languages | public | |
| POST /countries, PUT /countries/:id, POST /categories, PUT /categories/:id | E | |
| POST /countries/:id/verify-emergency | R | needs number and source |
| GET /resources*, /resources/:id* | public | `country, category` |
| POST /resources, PUT /resources/:id | E | `category_id, country_id, source_url, internal_notes, translations` |
| DELETE /resources/:id | E, R | archives |
| GET /verification | staff | review queue and history |
| POST /verification | R | `type, id, status, notes` (note required to verify) |
| POST /verification/publish | R | `type, id, published`; only verified items |
| PUT /verification/:id | R | edit a log note |
| GET /translations?entity= | staff | organization, service, resource, category, country |
| POST /translations, PUT /translations/:id | E | `entity, entity_id, lang, values` (PUT: `entity, values`) |
| GET /stats, /settings | staff | PUT /settings: super_admin |
| GET/POST /admin-users, PUT /admin-users/:id | super_admin | |
| GET /summary, /health | public | |
| POST /emergency-cases | public, explicit `consent: true` required | Creates a minimal report only for a country with an active, verified emergency number; no user identity, contacts, message or location |
| GET /emergency-cases | reviewer, super_admin | Cases and their consent timestamps; unresolved cases remain visible |
| PUT /emergency-cases/:id | reviewer, super_admin | Update status, priority or assign a verified, published organization in the same country |
| POST /user-activity | public, explicit `consent: true` required | Stores only one allow-listed event name and timestamp |
| GET /user-activity | reviewer, super_admin | Anonymous opted-in events from the last 90 days |
| POST /safety-assistant, /ai/chat | public, explicit `consent: true` required | Sends the latest conversation context to the backend-configured AI provider; conversations are not stored by NORA |
| POST /ai/summarize | public, explicit AI consent required | Creates a user-reviewable case draft only; does not store it |
| POST /ai/reports | public, explicit report consent required | Stores only the reviewed summary/category/priority and country/contact fields the user chose; raw chats are never saved |
| GET /admin/ai-reports?status=&category=&lang= | reviewer, super_admin | Filtered submitted reports plus total/status counts |
| GET /admin/ai-reports/:id | reviewer, super_admin | One submitted report, including only voluntarily supplied contact details |
| PATCH /admin/ai-reports/:id/status | reviewer, super_admin | Set status to `new`, `pending`, `in_progress`, or `resolved` |
| POST /ai/fake-call | public, explicit `consent: true` required | Generates a fictional simulated caller response; no real person is contacted |
| POST /ai/text-to-speech | public, explicit `consent: true` required | Returns generated MP3 audio; not cached or stored by NORA |
| POST /ai/speech-to-text?consent=true&lang=sq|mk|bcms | public, explicit consent and audio upload required | Accepts short WebM/MP4/WAV/MP3 audio and returns a transcript; clips/transcripts are not persisted |

`translations` format: `{ "sq": { "description": "..." }, "mk": { ... } }`.
