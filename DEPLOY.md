# SHEild demo on alwaysdata

Use the alwaysdata account’s HTTPS address. Express serves the calculator at `/`, the separate admin sign-in at `/admin.html`, and the API at `/api`. The hidden menu uses in-memory routing and needs no URL rewrites. A single origin preserves the existing secure admin cookies and avoids a cross-origin API. MariaDB runs on alwaysdata as well.

## Hosting setup

1. In `https://admin.alwaysdata.com`, open **Databases → MySQL**. Create a fresh demo database and a dedicated database user with full access to that database. Use the exact host, database name and username displayed there.
2. Upload `sheild-hosted-demo.tar.gz` via SFTP and extract it from the SSH shell into a new deployment directory:

   ```sh
   mkdir -p ~/sheild-demo
   tar -xzf ~/sheild-hosted-demo.tar.gz -C ~/sheild-demo
   cd ~/sheild-demo/backend
   export NODEJS_VERSION=22 NODE_ENV=production
   npm ci --omit=dev
   ```

3. In the SSH shell, initialize the empty database and create the first demo admin. Replace the three placeholders with the actual values. Password prompts keep secrets out of shell history.

   ```bash
   export DB_HOST='mysql-ACCOUNT.alwaysdata.net' DB_NAME='ACCOUNT_sheild_demo' DB_USER='ACCOUNT_DBUSER'
   read -rsp 'Database password: ' DB_PASSWORD; printf '\n'; export DB_PASSWORD
   npm run db:init -- --existing
   read -rp 'Demo admin email: ' ADMIN_EMAIL; export ADMIN_EMAIL
   export ADMIN_NAME='SHEild Demo Administrator'
   read -rsp 'Demo admin password: ' ADMIN_PASSWORD; printf '\n'; export ADMIN_PASSWORD
   npm run seed:admin
   unset DB_PASSWORD ADMIN_EMAIL ADMIN_NAME ADMIN_PASSWORD
   ```

4. In **Web → Sites**, configure the account’s `ACCOUNT.alwaysdata.net` address as a **Node.js** site. Set working directory to `/home/ACCOUNT/sheild-demo/backend`, command to `node src/server.js`, and enable the HTTP-to-HTTPS redirect. alwaysdata supplies the bind address and port. Set these values in the site's **Environment** field:

   ```dotenv
   NODEJS_VERSION=22
   NODE_ENV=production
   TRUST_PROXY=1
   CORS_ORIGINS=https://ACCOUNT.alwaysdata.net
   DB_HOST=mysql-ACCOUNT.alwaysdata.net
   DB_PORT=3306
   DB_NAME=ACCOUNT_sheild_demo
   DB_USER=ACCOUNT_DBUSER
   DB_PASSWORD=enter-the-database-password-here
   ```

   Leave `GROQ_API_KEY`, `OPENAI_API_KEY` and `OLLAMA_BASE_URL` unset for this demo. Model-backed AI and optional AI audio are disabled, and the scripted Fake Call is available. The fresh seed has no emergency numbers or personal records. Use synthetic entries during testing and share the demo login privately.

## Verification after deployment

- Open `https://ACCOUNT.alwaysdata.net/` and calculate `2 + 3 =`. Hold `0` for about 1.5 seconds, verify the hidden menu opens, and use Quick Exit to return to the calculator. Confirm the address stays at `/`.
- Open `https://ACCOUNT.alwaysdata.net/admin.html` in a fresh session. Check that the login form appears, sign in with the demo account, open the dashboard, sign out, and verify that access requires signing in again.
- Check that `/api/health` returns `{"ok":true}`, `/api/auth/me` returns `401` when signed out, and the app lists the seeded countries. Check that SOS offers no dialable emergency number on the fresh seed and Fake Call runs as a simulation.
