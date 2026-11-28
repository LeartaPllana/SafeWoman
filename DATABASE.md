# Database (MySQL, InnoDB, utf8mb4)
Source of truth: `backend/database/schema.sql`. Reference data: `seed.sql`.

| Table | Purpose |
|---|---|
| admin_users | Staff accounts, bcrypt hash, role, status |
| admin_sessions | SHA-256 hash of each session token, expiry |
| languages | UI and spoken languages |
| countries, country_translations | Country, verified official emergency number/source, and separately labeled temporary NORA SOS contact |
| categories, category_translations | Support categories |
| organizations, organization_translations | Public contacts; translated description, access, hours |
| organization_categories, organization_languages | Many-to-many links |
| support_services, support_service_translations | Services of an organization (draft/published) |
| safety_resources, safety_resource_translations | Reviewed guidance; country optional (empty = all) |
| verification_logs | Every status change: who, from, to, note |
| admin_activity_logs | Staff actions only |
| app_settings | Review interval in days |
| emergency_cases | Minimal SOS case record, created only after explicit per-report consent; no identity, location, contacts, or message |
| user_activity_events | Optional event name, timestamp, and country; no user ID or IP stored in the table; retained for 90 days; dashboard exposes aggregates only |

**Relationships:** organization → country; organization ↔ categories and languages; service →
organization and category; resource → category and optional country; logs → organization or resource.
Foreign keys enforce these. Deleting an administrator keeps history (`SET NULL`); the API disables
accounts rather than deleting them, and archives organizations and resources.

**Public visibility:** `status='verified' AND is_published=1`; services also need `status='published'`.

**Deliberately absent:** app users, locations, private trusted contacts, emergency messages, fake-call history, and routine SOS history. `emergency_cases` contains only an opted-in report with country, time, SOS type/high priority, call/dialer status, demonstration flag, optional verified institution assignment, and a fixed note that dialer completion is unknown. Resolved cases are removed after 90 days.

Schema changes after first setup need your own migration: `CREATE TABLE IF NOT EXISTS` does not alter tables.
The AI Safety Reports feature adds `ai_safety_reports`; re-run `npm run db:init` to create it on an existing local database.
It stores only a report summary reviewed and explicitly submitted by a user, plus optional country/contact details.
Private AI chat history is never stored.
`db:init` now adds `countries.sos_contact_number` to existing databases. The local NORA setup stores the
temporary contact only on Kosovo; this is public app configuration, not a private user contact or official number.
