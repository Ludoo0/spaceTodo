<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/public/og-image-dark.png">
  <img src="frontend/public/og-image.png" alt="spacetodo – Clear your head. Capture everything, sort it once a week, and let yourself forget the rest." width="720">
</picture>

**Get everything out of your head in seconds, sort it once a week, and stop worrying about forgetting things.**

A calm, self-hosted inbox, task list and notebook for every area of your life.

[![CI](https://github.com/Ludoo0/spaceTodo/actions/workflows/ci.yml/badge.svg)](https://github.com/Ludoo0/spaceTodo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Ludoo0/spaceTodo?sort=semver)](https://github.com/Ludoo0/spaceTodo/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-4c63d2)](LICENSE)
![Self-hosted](https://img.shields.io/badge/self--hosted-Docker-5fa38c)

[Features](#-features) · [Screenshots](#-screenshots) · [Quick start](#-quick-start) · [Configuration](#%EF%B8%8F-configuration) · [Try it locally](#-local-development)

</div>

---

## Why SpaceTodo?

Family, work, hobbies, volunteering: thoughts come from everywhere, all day. Keeping them in your head is stressful, and you still forget things. SpaceTodo gives them one trusted place and a simple routine:

| | Step | What happens |
| --- | --- | --- |
| ✍️ | **Capture** | Type a thought into the quick capture field (or press `N`). No space, no date, no decision. It lands in your inbox. |
| 🗂️ | **Sort** | Once a week, the guided review walks you through the inbox: task, maybe-someday, note, or delete. Then a quick look at each space. |
| ✅ | **Do** | The *Today* view shows what's overdue, due today and starred, across all areas of your life. Push reminders nudge you when it matters. |

Because nothing gets lost, your head doesn't have to hold on to it.

## ✨ Features

**Capture & organize**
- ⚡ Quick capture on every page (`N`) and a mobile-first capture page
- 📥 Inbox for everything that isn't sorted yet
- 🗂️ **Spaces** for each area of your life, with their own colors
- ✅ Tasks, 💭 *maybe* items and 📝 notes inside each space
- 📅 Due dates with optional times, ⭐ important tasks
- ↩️ Undo for deleted items
- 🔗 Optional link per item, e.g. to an Obsidian note (`obsidian://…`) or a web page

**Stay on top of it**
- ☀️ *Today* view across all spaces: overdue, due today, important
- 🔄 Guided weekly review with keyboard shortcuts
- 🔔 Web Push reminders for due tasks and your weekly review
- 🔍 Search across all spaces and the inbox (press `/`)
- ⚙️ Configurable review day, time and time zone (taken from your browser on first login)

**Works with your AI assistant**
- 🤖 Built-in **MCP server**: let Claude and other assistants read your tasks, plan your week, tick things off and sort your inbox
- 🔑 Sign in from the assistant (OAuth), read-only or read/write, no keys to copy

**Made to feel calm**
- 🌗 Light and dark mode (follows your system or pick one)
- 📱 Installable web app (PWA) for phone and desktop
- 🌍 English and German interface (follows your browser on first login, change it in the settings)

**Self-hosted & private**
- 🔐 Login via your own OpenID Connect provider (Authorization Code + PKCE), no password database
- 🐘 PostgreSQL for data and sessions
- 🐳 Docker Compose setup
- 🛡️ CSRF protection and rate limiting

## 📸 Screenshots

<table>
  <tr>
    <td colspan="3">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/today-dark.png">
        <img src="docs/screenshots/today-light.png" alt="Today view: overdue, today and important tasks across all spaces">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-capture-light.png" alt="Quick capture on a phone" width="240"><br><sub>Capture</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-today-dark.png" alt="Today view on a phone in dark mode" width="240"><br><sub>Today (dark)</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-inbox-light.png" alt="Sorting the inbox on a phone" width="240"><br><sub>Inbox</sub></td>
  </tr>
</table>

<details>
<summary>More screenshots</summary>

**Inbox:** give every entry a place
![Inbox with entries to sort into spaces](docs/screenshots/inbox-light.png)

**Spaces:** tasks, maybe items and notes per area of your life
![A space with its tasks](docs/screenshots/space-light.png)

**Weekly review:** one entry at a time, with keyboard shortcuts
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/review-dark.png">
  <img src="docs/screenshots/review-light.png" alt="Guided weekly review">
</picture>

</details>

## 🚀 Quick start

**You need:** Docker with Docker Compose, and an OpenID Connect provider such as Keycloak, Authentik, Zitadel, Authelia, Pocket ID, Google Workspace or Microsoft Entra ID.

```bash
git clone https://github.com/Ludoo0/spaceTodo.git
cd spaceTodo
cp .env.example .env
```

Edit `.env` and set at least:

```env
POSTGRES_PASSWORD=change-me
SESSION_SECRET=change-me            # e.g. openssl rand -hex 32

OIDC_ISSUER_URL=https://your-oidc-provider.example.com
OIDC_CLIENT_ID=your-client-id
OIDC_CLIENT_SECRET=your-client-secret

FRONTEND_URL=http://localhost:8080
OIDC_REDIRECT_URI=http://localhost:8080/auth/callback
```

Start it:

```bash
docker compose up -d --build
```

SpaceTodo now runs at <http://localhost:8080> (change the port with `HTTP_PORT`).

> [!TIP]
> Want to look around first, without setting up a login provider? Use [`./dev.sh`](#-local-development): it starts everything locally with a mock login.

## ⚙️ Configuration

SpaceTodo is configured through environment variables. See [`.env.example`](.env.example) for the full list.

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | Yes | Password for the PostgreSQL database |
| `SESSION_SECRET` | Yes | Secret that protects sessions; use a long random value |
| `OIDC_ISSUER_URL` | Yes | Base URL of your OIDC provider |
| `OIDC_CLIENT_ID` | Yes | OIDC client ID |
| `OIDC_CLIENT_SECRET` | Yes | OIDC client secret |
| `OIDC_REDIRECT_URI` | Yes | Callback URL, `${FRONTEND_URL}/auth/callback` |
| `FRONTEND_URL` | Yes | Public URL of the app; also used for link previews |
| `COOKIE_SECURE` | Production | `true` when served over HTTPS |
| `TRUST_PROXY` | Production | Number of reverse proxies in front of the backend, including the bundled Nginx; defaults to `1`. See [Production](#-production) |
| `OIDC_SCOPES` | No | Defaults to `openid profile email` |
| `HTTP_PORT` | No | Port exposed by Docker, defaults to `8080` |
| `VAPID_PUBLIC_KEY` | No | Enables push notifications together with the two below |
| `VAPID_PRIVATE_KEY` | No | Private key of the VAPID key pair |
| `VAPID_SUBJECT` | No | Contact for push services, e.g. `mailto:you@example.com` |

### 🔔 Push notifications

Push is optional. To enable it, generate a key pair once and add it to `.env`:

```bash
bunx web-push generate-vapid-keys     # or: npx web-push generate-vapid-keys
```

Then turn notifications on per device under **Settings › Notifications**. Push requires HTTPS (or `localhost`). On iPhone it works only when SpaceTodo is added to the home screen and opened from there (iOS 16.4+).

## 🔐 OIDC setup

SpaceTodo uses the **Authorization Code flow with PKCE**. Create a confidential (web) client in your provider with:

- **Grant type:** Authorization Code, PKCE supported
- **Scopes:** `openid profile email`
- **Redirect URI:** `${FRONTEND_URL}/auth/callback`, e.g. `http://localhost:8080/auth/callback`

The provider must serve a discovery document at `<OIDC_ISSUER_URL>/.well-known/openid-configuration`.

<details>
<summary>Keycloak example</summary>

1. **Clients › Create client**, type **OpenID Connect**.
2. Enable **Client authentication**.
3. Add the redirect URI `http://localhost:8080/auth/callback`.
4. Copy the client secret and configure:

```env
OIDC_ISSUER_URL=https://<your-keycloak>/realms/<your-realm>
OIDC_CLIENT_ID=spacetodo
OIDC_CLIENT_SECRET=<your-client-secret>
OIDC_REDIRECT_URI=http://localhost:8080/auth/callback
```

</details>

SpaceTodo never stores passwords. On the first login it creates a local user linked to the provider's `sub` claim.

## 🤖 MCP server (AI assistants)

SpaceTodo includes a [Model Context Protocol](https://modelcontextprotocol.io) server at `${FRONTEND_URL}/mcp` (Streamable HTTP). Assistants sign in with OAuth: the browser opens, you log in as usual and choose whether the assistant may only read or also change things, and [which spaces](#access-per-space) it gets. There are no API keys.

| Tool | What it does | Access |
| --- | --- | --- |
| `overview` | Today's date, inbox, overdue, due in 7 days, ⭐ starred, stale tasks | read |
| `list_spaces` | Spaces with counts | read |
| `list_items` | Filter by kind, space, status, star, due date, or full-text search | read |
| `get_item` | One item with its full text | read |
| `create_item` | New task, someday item, note or inbox item, optionally with a link (web page or `obsidian://` note) | write |
| `update_item` | Tick off, star, rename, move, sort inbox items, set due dates and repeat rules | write |
| `delete_item` | Delete inbox items and notes (tasks are ticked off, not deleted) | write |
| `create_space` | New space | write, all spaces |

**Claude Code**

```bash
claude mcp add --transport http --scope user spacetodo https://spacetodo.example.com/mcp
```

Then run `/mcp` in Claude Code, pick **spacetodo** and choose **Authenticate**.

**Other clients** need support for MCP sign-in (OAuth with dynamic client registration). The URL is `https://spacetodo.example.com/mcp`.

Connected assistants are listed under **Settings › AI assistants (MCP)**; **Disconnect** ends their access immediately.

### Access per space

You decide for each assistant what it can reach, on the consent page and later under **Settings › AI assistants (MCP) › Access**:

<img src="docs/screenshots/mcp-access-light.png" alt="Access settings of an assistant with read and write switches for the inbox and each space" width="720">

- **All spaces** covers the inbox and every space, including future ones.
- **Only selected spaces** has a *Read* and a *Write* switch for the inbox and for each space. Writing includes reading. New spaces stay off until you turn them on, and the assistant cannot create spaces.

The server checks this for every tool call, so changes apply immediately, also to assistants that are already signed in. A space without read access does not exist for the assistant: its name, items and counts are left out everywhere, and asking for it by id gives the same answer as an unknown id. Moving an item needs write access to both places.

The choice belongs to your account and the assistant. It survives token renewal, and when the assistant signs in again your last choice is already filled in. An assistant that you allowed to read only stays read-only whatever the switches say; disconnect it and sign in again to change that. Connections from before this feature keep access to all spaces until you change it.

Security notes: authorization code flow with PKCE, access tokens valid for one hour, refresh tokens that change on every use and expire after 90 days without use. Only SHA-256 hashes of tokens are stored, and they work only on `/mcp`, never on the REST API. Requests with a foreign `Origin` header are rejected (DNS rebinding protection), and each connection is rate-limited. The MCP server needs HTTPS (or `localhost`) and is turned off otherwise. Changing `SESSION_SECRET` means assistants have to be set up again.

> [!IMPORTANT]
> API keys from version 2.1 (`st_...`) no longer work. Remove the old entry (`claude mcp remove --scope user spacetodo`), add the server again as shown above and sign in.

## 🌐 Production

Run SpaceTodo behind an HTTPS reverse proxy (Caddy, Traefik, Nginx, …) and set:

```env
FRONTEND_URL=https://spacetodo.example.com
OIDC_REDIRECT_URI=https://spacetodo.example.com/auth/callback
COOKIE_SECURE=true
TRUST_PROXY=2
```

`TRUST_PROXY` is the number of reverse proxies a request passes, counting the Nginx that comes with SpaceTodo: `2` with one proxy of your own, `3` with two in a row. SpaceTodo needs it to see the real address of each visitor:

- **Too low:** everyone shares one address and thus one rate limit, so a single client can block logins and assistants for all others.
- **Too high:** clients can fake their address with an `X-Forwarded-For` header and get around the rate limits.

A CDN such as Cloudflare counts as one more proxy, unless your own proxy already restores the visitor's address.

Register exactly that callback URL with your OIDC provider and use a strong, random `SESSION_SECRET`.

### Database & upgrades

Data lives in the Docker volume `db_data`. The backend updates the schema on startup (`sequelize.sync({ alter: true })`) and runs one-time data migrations when needed.

> [!IMPORTANT]
> **Back up before every upgrade**, especially across major versions. Upgrading to **2.0** moves all todos and notes into the new data model and removes the old tables. Upgrading to **3.0** replaces API keys for the MCP server with OAuth sign-in, so assistants have to be connected again. See the [release notes](https://github.com/Ludoo0/spaceTodo/releases).

```bash
docker compose exec db pg_dump -U spacetodo spacetodo > spacetodo-backup.sql
```

## 💻 Local development

Try the full app locally with one command. You need [Bun](https://bun.sh) and Docker.

```bash
./dev.sh
```

This starts PostgreSQL and a **mock login server** in Docker, then the backend and frontend with live reload. Open <http://localhost:5173> and sign in with **any user name**; the same name always gets the same account. Push notifications work on `localhost` too.

```bash
./dev.sh stop     # stop the containers, keep the data
./dev.sh reset    # delete all local test data
```

<details>
<summary>Running backend and frontend separately</summary>

```bash
cd backend && bun install && bun run dev     # API on :4000, needs DATABASE_URL
cd frontend && bun install && bun run dev    # UI on :5173, proxies /api and /auth
```

Checks (also run in CI):

```bash
bun run typecheck && bun run lint && bun run build
```

The backend also has tests. They need the PostgreSQL from `docker-compose.dev.yml` (or `TEST_DATABASE_URL`) and use their own database, `spacetodo_test`:

```bash
cd backend && bun run test
```

</details>

## 🏗️ Architecture

```mermaid
flowchart LR
    B[Browser / PWA] --> N[Nginx<br/>static frontend]
    N -- "/api, /auth, /mcp" --> A[Bun backend<br/>Express + Sequelize]
    C[AI assistant<br/>MCP client] -- "/mcp + OAuth" --> N
    A --> P[(PostgreSQL<br/>data + sessions)]
    A -- login --> O[OIDC provider]
    A -- Web Push --> W[Browser push services]
    W -.-> B
```

| Part | Stack |
| --- | --- |
| Frontend | React, Vite, TypeScript, service worker for push |
| Backend | Bun, Express, Sequelize, Zod, `openid-client`, `web-push`, MCP TypeScript SDK |
| Database | PostgreSQL |
| Deployment | Docker Compose, Nginx |

```text
.
├── backend/                 # Bun + TypeScript API
├── frontend/                # React + Vite app
├── docs/screenshots/        # images for this README
├── docker-compose.yml       # production setup
├── docker-compose.dev.yml   # local Postgres + mock login
├── dev.sh                   # one-command local setup
└── .env.example
```

## 🗺️ Roadmap

- [x] Inbox, quick capture and weekly review
- [x] Due dates, times and push reminders
- [x] Installable web app and dark mode
- [x] MCP server with OAuth sign-in
- [x] Recurring tasks (daily, weekdays, weekly, monthly or a custom interval such as every 3 months)
- [x] Search across spaces
- [x] English interface
- [x] Access per space for AI assistants
- [ ] Voice capture
- [ ] "Share to SpaceTodo" from other apps
- [ ] Import / export

Ideas and feature requests are welcome in [Issues](https://github.com/Ludoo0/spaceTodo/issues).

## 🤝 Contributing

Contributions are welcome! For larger changes, please open an issue first so we can talk about the approach. Then fork, create a branch, run the checks above and open a pull request.

## 🔒 Security

Please **don't** report vulnerabilities in public issues. See [`SECURITY.md`](SECURITY.md) for how to report them privately.

SpaceTodo is self-hosted, so you are responsible for your deployment: use HTTPS, keep secrets out of git, don't expose PostgreSQL publicly, keep images up to date and back up regularly.

## 📄 License

[MIT](LICENSE)
