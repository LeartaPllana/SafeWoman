# Privacy and safety limits

## Stays on the device
| Data | Storage |
|---|---|
| Trusted contacts, access settings and code, caller name, language, chosen country, cached emergency numbers | Browser localStorage (`calc.*` keys), **not encrypted** |
| NORA's temporary SOS contact number | MySQL country configuration and the public development API; configured for all seven active countries in this hackathon setup |
| Location and emergency message text | Held in memory unless you explicitly share a location with dashboard staff |
| Location shared with dashboard | Coordinates and submission time only. Reviewers can view submissions for 24 hours. Expired submissions are removed on the next location submission or staff lookup. |
| User activity consent | Local storage; disabled by default and can be revoked in Privacy settings |

*Privacy → Erase* removes the local `calc.*` data. It does not clear browser history or the app cache.
Browsers may also delete local storage on their own.

## What leaves the device
- **To the NORA server:** requests for public information, including language, filters and search text.
  The server and network can see the IP address, and hosting providers may log requests.
  NORA does not persist public search or request bodies.
- In this development demonstration, the configured temporary SOS number is visible to app users in
  each active country. Tapping SOS opens the device dialer with that number; the user confirms the call.
  It is a demo contact, not a police or emergency-service number. Production hides demo numbers.
- AI Safety chat replies and report summary drafts use Ollama on the computer running NORA by default. If the hosted demo uses Groq, NORA sends relevant messages to Groq only after you opt in. NORA does not store chat history. Submitted reports are stored separately. AI can make mistakes, and the assistant is not a monitored or professional service.
- After an AI reply, the user may keep it private or choose **Report this situation**. Reporting generates
  an editable summary draft; this does not save it. NORA stores only the summary and category/priority the
  user reviews and submits after checking a separate consent box. Country and contact details are omitted
  unless the user opts to include them. Anonymous reports contain no contact fields. Submitted reports are
  visible to authorized dashboard reviewers and database administrators. The Admin Dashboard is a
  demonstration system, not a monitored support service.
- Optional voice input is available only in Fake Call, after the user enables it and grants microphone
  permission. A short clip (up to 10 seconds) is sent through NORA's backend to the configured OpenAI
  transcription API; NORA does not retain the recording. Optional spoken replies send text to OpenAI
  text-to-speech. Audio starts only after the user opts in. Without a configured API key, scripted on-screen
  text remains available.
- Fake Call uses a generated ringtone and remains a simulation. It may use built-in speech or optional AI
  speech only after the user taps the audio control. It never contacts a real person or creates a cellular call.
- **Only when you act:** the dialer, SMS or share target you choose receives the number, message or
  location link. A location link opens Google Maps for whoever taps it. Official websites and email
  links open third parties.
- The browser's location service may contact its provider when you ask for your location.
- With separate analytics opt-in, NORA stores an event type, timestamp, and selected country (when
  available) for SOS activation, AI session, Fake Call activation/completion, or guide use. There is no
  user ID or IP column; the dashboard displays only aggregates and event rows are deleted after 90 days.
  Web hosting and network layers may still process IP addresses.
- An SOS case is created only when the user enables emergency report consent in Privacy settings and taps SOS. It contains
  country, time, SOS type/high priority, status, consent time, dialer-opened status, demo/live label,
  and an optional verified institution assignment. Dialer opening is not proof the call completed. It never contains identity,
  contacts, message text or location. Unresolved cases remain until resolved; resolved cases are
  deleted after 90 days.
- The Emergency Cases dashboard is a demonstration case-management system with no monitored staff
  and no connection to emergency responders. It must not be treated as an emergency service.

## Anonymous Community
- Community access is only available after opening the hidden calculator interface. Participation uses
  a random, HttpOnly, SameSite cookie. The database stores only a SHA-256 session hash to let a member
  edit or delete their own posts and comments and to enforce temporary moderation restrictions. It does
  not store a real name, email, phone number, profile photo, IP address, location, or device fingerprint.
- Posts, comments and shared group-chat messages are saved as **pending** and remain visible only to their author until a reviewer
  approves them. Approved chat is visible to the whole anonymous community; there are no private messages or member-to-member contact details. Reports move public content back to pending review immediately. This is a demonstration
  moderation workflow: nobody is guaranteed to be monitoring it, so the community must not be publicly
  launched until regular moderator coverage and response procedures are in place.
- The app warns against sharing identifying details and rejects obvious email addresses, phone numbers,
  social handles, and address/name disclosures. Detection is imperfect; users should still review content.
  A basic rule-based flag highlights some threats and spam for moderators. It is not an AI safety review.
- Community text is shared with authorized reviewers as needed to moderate it. Peer advice is not
  professional or emergency assistance. Members are anonymous but not identity-verified as women.
- A member can delete their own posts, comments and chat messages; these disappear from public view immediately and
  deleted/removed content is erased after 180 days. Published content stays available until deleted or
  removed. Content reports are retained for 180 days; moderation logs are retained for 365 days.
  Reactions are tied only to a session hash and are deleted when their post is deleted.

## Administrators
They manage public information and user-approved reports only. NORA has no end-user account table and does
not store private chats, call history, recordings, or locations that you have not explicitly shared with the dashboard. The AI Safety Reports table stores only
consented, user-reviewed summaries plus country/contact fields the user voluntarily included. Staff actions
are logged.

## What NORA cannot protect against
NORA is **not invisible, undetectable or impossible to monitor**. A calculator appearance does not remove:
browser history (including the site address), installed-app lists and screen-time reports, DNS,
router or employer logs, spyware, screen recording or keyloggers, phone bills, call logs, sent SMS,
clipboard contents, share-sheet suggestions, notifications or permission records, or the site's code.
The optional access code is stored in plain text. Using several trigger keys does not make NORA harder
to detect. Quick exit hides the screen; it erases no traces.

If someone may be monitoring the phone, use a different safe device where possible.

## Before real-world use
Get a safety review from a women's support organization, a security audit, and legal advice on data
protection (hosting logs and admin accounts are personal data). Never publish confidential shelter addresses.
# Calculator disguise and privacy limits

The public calculator uses neutral `Calculator` browser and installed-app metadata, a calculator icon, and a neutral root URL. Private screens use an in-memory router so their internal paths are not added to the browser address bar or history.

These measures are not complete concealment. Previously recorded browser history, referrers, screenshots, operating-system app lists, notifications, network logs, device monitoring, and call/SMS records cannot be automatically erased or controlled by a website. Installation does not guarantee invisibility. Users should use a safer device when needed.

