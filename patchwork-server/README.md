# Patchwork Server

One small Node.js server for Patchwork OS:

- **Web proxy** for the Browser app, using [Scramjet](https://github.com/MercuryWorkshop/scramjet) by Mercury Workshop. Sites that refuse to load inside other pages (Google, YouTube, Discord, GitHub…) open through it.
- **Relay** for Global Chat, Inbox and Meet, so people on different computers can reach each other.
- **Patchwork OS itself** at `/` (it's in `public/index.html`). Opening your server's address opens Patchwork with the proxy already connected.

## Run it on your computer

Needs Node.js 22 or newer.

```
npm install
npm start
```

Open http://localhost:3030. Or, in any copy of Patchwork, go to Browser → ⋯ → Proxy setup and enter `http://localhost:3030`.

The first start downloads the latest Scramjet files from npm, so the server needs internet access when it starts.

## Put it online

Service workers (which Scramjet uses) only run on **https://** addresses, or on localhost. Any host that runs Node and allows WebSockets works.

**Render (free tier)**
1. Put this folder in a GitHub repository.
2. On render.com: New → Blueprint → pick the repository. `render.yaml` sets everything up.
3. Copy the https address Render gives you into Patchwork → Browser → Proxy setup.

Free Render servers fall asleep when unused and take up to a minute to wake.

**Fly.io, Railway, a VPS**
The `Dockerfile` works anywhere that runs containers. On a VPS behind nginx, forward WebSocket upgrades for `/wisp/` and `/relay`:

```
location / {
    proxy_pass http://127.0.0.1:3030;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
}
```

## Settings (environment variables)

| Variable | What it does |
| --- | --- |
| `PORT` | Port to listen on (default 3030) |
| `PROXY_PASSWORD` | Ask for this password before the proxy works. Recommended once it's online. |
| `RELAY_KEY` | Only relay chat messages that carry this key. Put the same key in Patchwork → Settings → Network → Key. |
| `ISOLATE` | Set to `1` to send cross-origin isolation headers (helps a few heavy sites, can break others). |

## Good to know

- Hosts with data-centre IP addresses get more CAPTCHAs, and YouTube can be unreliable through them.
- Google sign-in usually refuses proxies. Most other sign-ins work.
- Scramjet is licensed AGPL-3.0 by Mercury Workshop. Follow the rules of any network you use this on.

## Endpoints

- `/frame.html` — the proxy page Patchwork's Browser loads (driven with postMessage)
- `/health` — status JSON Patchwork uses to show "Connected"
- `/relay` — WebSocket relay: every JSON message is sent to everyone else in the same `room`
- `/wisp/` — Scramjet's Wisp tunnel
