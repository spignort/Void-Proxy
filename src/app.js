import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { uvPath } from "@titaniumnetwork-dev/ultraviolet";
import { epoxyPath } from "@mercuryworkshop/epoxy-transport";
import { baremuxPath } from "@mercuryworkshop/bare-mux/node";

const __dirname = dirname(fileURLToPath(import.meta.url));
export const publicPath = join(__dirname, "..", "public");

const app = express();

app.use((req, res, next) => {
	res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
	res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
	next();
});

app.use(express.static(publicPath));
app.use("/uv/", express.static(uvPath));
app.use("/epoxy/", express.static(epoxyPath));
app.use("/baremux/", express.static(baremuxPath));

app.all("/wisp/", (req, res) => {
	// NOTE: this route only answers plain HTTP. Real Wisp traffic needs a
	// WebSocket upgrade, handled in src/index.js. Serverless platforms
	// (Vercel) don't support upgrades, so the frontend auto-fails-over to
	// a public/external Wisp server (see public/index.js).
	if (req.headers.upgrade?.toLowerCase() === "websocket") {
		res.status(426).send(
			"Wisp requires a WebSocket upgrade. This host accepted the upgrade header but cannot complete raw WebSocket upgrades here (expected on Vercel serverless) — the frontend will fail over to an external Wisp server, or point it at your own via ?wisp=wss://your-server/wisp/.",
		);
		return;
	}
	res.status(426).send(
		"Wisp endpoint: connect with a WebSocket client (wss://<host>/wisp/). If you see this on Vercel, that is expected — Vercel serverless does not support WebSocket upgrades, so the frontend uses an external Wisp server instead.",
	);
});

app.use((req, res) => {
	res.status(404);
	res.sendFile(join(publicPath, "404.html"), (err) => {
		if (err) res.send("404 Not Found");
	});
});

export default app;
