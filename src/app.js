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
	if (req.headers.upgrade?.toLowerCase() === "websocket") {
		res.status(426).send(
			"Wisp requires a WebSocket upgrade. This host does not support raw WebSocket upgrades on this route — host the server on a VPS/Railway/Node host, or point the frontend at an external Wisp server.",
		);
		return;
	}
	res.status(426).send(
		"Wisp endpoint: connect with a WebSocket client (wss://<host>/wisp/).",
	);
});

app.use((req, res) => {
	res.status(404);
	res.sendFile(join(publicPath, "404.html"), (err) => {
		if (err) res.send("404 Not Found");
	});
});

export default app;
