# Amore Vote

Simple one-time web app for the Amore Dio coordinator election.

## How it works

- The admin keeps one list of names. Every name is both a voter and a candidate.
- Each round, every registered voter picks one candidate (single choice). A voter may vote for themselves and may change their vote until the round closes.
- Voter identity is name-only: a voter opens the site and picks their name. That browser is locked to the name (an active session), so no one else can open it. The voter can reopen their ballot as long as the session is active, log out to release the name, and the admin can also disconnect a session.
- A name can have only one ballot per round. The admin sees a live tally and who has not voted yet, then closes the round.
- Results become public after a round closes.
- The admin manually selects which candidates advance to the next round (quick "Select top 3" / "Select top 10" buttons are provided; ties are resolved by the admin).
- All registered voters vote again in the next round, even if their own candidacy was eliminated. Active sessions carry over between rounds.
- Repeat until the admin clicks **Finish election**.

## Stack

- Next.js 16 (App Router, server actions) + TypeScript
- PostgreSQL via `pg` (Neon on Vercel, or any Postgres including a local one)
- No ORM, no CSS framework. Tables are created automatically on first request.

## Local development

Requirements: Node 20.9+ and a PostgreSQL database.

```bash
npm install
cp .env.example .env.local
# edit .env.local with your DATABASE_URL and admin credentials
npm run db:init   # optional: creates tables now instead of on first request
npm run dev
```

Open http://localhost:3000. Admin is at http://localhost:3000/admin.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string. `POSTGRES_URL` is also accepted. |
| `ADMIN_USERNAME` | recommended | Admin login username (defaults to `admin`). |
| `ADMIN_PASSWORD` | recommended | Admin login password (defaults to `admin`). |
| `SESSION_SECRET` | recommended | HMAC secret for the admin session cookie (defaults to `ADMIN_PASSWORD`). |

## Hosting

Both options use the same code and the same `DATABASE_URL` setting.

### Option A — Vercel + Neon (no machine dependency)

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo.
3. Add a Postgres database: in the project, **Storage → Create Database → Neon** (Vercel Marketplace). This injects `DATABASE_URL` (or `POSTGRES_URL`) into the project automatically.
4. In **Settings → Environment Variables**, add `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `SESSION_SECRET` (e.g. `openssl rand -hex 32`). Apply to Production.
5. Deploy. Tables are created automatically on the first request.
6. Add the domain: **Settings → Domains → Add**, enter `sutz.world` (and `www.sutz.world` if wanted). Vercel shows the DNS records to create.
   - DNS is at Namecheap: either switch the domain's nameservers to Vercel's (`ns1.vercel-dns.com`, `ns2.vercel-dns.com`) or add the exact A/CNAME records Vercel shows at Namecheap's **Advanced DNS**.
   - To keep the rest of `sutz.world` DNS at Namecheap, use a subdomain like `vote.sutz.world` and add a CNAME to `cname.vercel-dns.com`.
7. Open the domain, go to `/admin`, add names, and start round 1.

### Option B — Run on your local machine + Cloudflare Tunnel

Good if you prefer keeping the server and database on your own machine. The machine must stay awake and online for the duration of the vote.

1. Set up a local Postgres database and `.env.local` (see Local development). `npm run db:init` creates the tables.
2. Build and start the production server:

   ```bash
   npm run build
   npm start          # listens on http://localhost:3000
   ```

3. Quick temporary public URL (no custom domain setup):

   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```

   Cloudflare prints a `https://…trycloudflare.com` URL you can share.

4. Custom domain `sutz.world` (or `vote.sutz.world`):
   - Add `sutz.world` to Cloudflare (free plan) and change the nameservers at Namecheap to the two Cloudflare nameservers shown.
   - Install `cloudflared`, then:

     ```bash
     cloudflared tunnel login
     cloudflared tunnel create amore-vote
     cloudflared tunnel route dns amore-vote vote.sutz.world
     ```

   - Create `~/.cloudflared/config.yml`:

     ```yaml
     tunnel: <tunnel-id-from-create>
     credentials-file: /Users/<you>/.cloudflared/<tunnel-id>.json
     ingress:
       - hostname: vote.sutz.world
         service: http://localhost:3000
       - service: http_status:404
     ```

   - Run the tunnel: `cloudflared tunnel run amore-vote`
   - On macOS, keep the machine awake with `caffeinate -i npm start` (or `caffeinate -i cloudflared tunnel run amore-vote`).

## Running the election

1. Log in at `/admin`.
2. Add every voter/candidate name individually, or use **Batch add from a text file**.
3. Click **Start round 1**. Share the site URL with voters.
4. Voters pick their name and cast one vote; their browser is locked to that name. They can reopen their ballot to change the vote until you close the round. If a voter switches devices, click **Disconnect** next to their name on the admin page to release it.
5. Watch the live tally and the "not voted yet" list. Click **Close round** when voting is done.
6. Results become public. On the admin page, select who advances (or use **Select top 3** / **Select top 10**) and click **Start round N with selected**.
7. Repeat. When 3 or fewer candidates remain and the final round is closed, click **Finish election**.

## Batch adding names

On the admin page, open **Batch add from a text file** under **Voters & candidates** and upload a plain text file.

Specification:

- UTF-8 plain text, one name per line.
- Blank lines are ignored.
- Leading/trailing whitespace is trimmed; repeated internal spaces are collapsed to one space.
- Names are case-insensitively unique. Duplicates already on the list, or repeated within the file, are skipped.
- Each name must be 80 characters or fewer. Longer lines are skipped and reported.
- Maximum 500 names per file; maximum file size 1 MB.
- If a round is currently open, newly added names join that round's candidate pool immediately.

To download the current voter/candidate list, click **Export names (.txt)** on the admin page. It downloads `names.txt` with one name per line, in the same format accepted by batch add.

## Resetting for a new election

Two reset options are available at the bottom of the admin page:

- **Reset election** — clears all rounds, ballots, results, and active sessions, but keeps the voter/candidate list. Use this to run the election again with the same names.
- **Reset everything** — removes all voters, rounds, ballots, and results, and starts from an empty election.

Equivalent SQL:

```sql
-- Reset election (keep names)
TRUNCATE ballots, round_candidates, rounds, settings RESTART IDENTITY CASCADE;
UPDATE voters SET session_token = NULL, session_started_at = NULL;

-- Reset everything
TRUNCATE ballots, round_candidates, rounds, voters, settings RESTART IDENTITY CASCADE;
```

Active sessions are stored on the `voters` rows and are cleared by both resets.
