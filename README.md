# Void Proxy

Ultraviolet proxy frontend (static) with an optional Node server that also hosts a
[Wisp](https://github.com/MercuryWorkshop/wisp-server-node) endpoint.

## How it fits together

- `public/` is the whole frontend. It is fully static and can be hosted anywhere.
- `src/` is a small Express server that serves `public/` and hosts `/wisp/` over
  WebSocket. This is only usable on a host that allows WebSocket upgrades
  (VPS, Railway, Render, local machine).
- The frontend connects to a Wisp server to proxy traffic. It uses the value in
  `public/config.js` (`window.__VOID_WISP_URL__`), or falls back to
  `wss://<current-host>/wisp/` when that is empty.

## Local development

```bash
npm install
npm start
```

Open http://localhost:8080 — the server hosts both the site and `/wisp/`.

## Deploy to Vercel

Vercel serves static files but **cannot accept WebSocket upgrades**, so the
self-hosted `/wisp/` route does not work there. Point the frontend at an external
Wisp server instead.

1. Push this folder to a Git repository and import it in Vercel.
   `vercel.json` already sets the install/build commands and
   `outputDirectory` to `public`, and adds the COOP/COEP headers Ultraviolet
   needs.
2. Add an environment variable (Project → Settings → Environment Variables):

   | Name       | Value                          |
   | ---------- | ------------------------------ |
   | `WISP_URL` | `wss://your-wisp-host/wisp/`   |

   The build step bakes this into `public/config.js`.
3. Deploy. You must redeploy after changing `WISP_URL` (it is a build-time
   value).

The Wisp server itself must be hosted somewhere that allows WebSockets (the
included `npm start` server on Railway/Render/a VPS works, or use a public
Wisp). It must be `wss://` because the Vercel site is served over HTTPS.

## Changing the Wisp server

- On Vercel: update the `WISP_URL` environment variable and redeploy.
- Anywhere else: edit `public/config.js`
  (`window.__VOID_WISP_URL__ = "wss://...";`) or leave it empty to use the
  same-origin `/wisp/` from the Node server.

## Notes

- `scripts/copy-vendor.mjs` copies Ultraviolet/Epoxy/BareMux assets from
  `node_modules` into `public/` during the build, and writes `public/config.js`
  when `WISP_URL` is set.
- `node_modules/` is not committed.
