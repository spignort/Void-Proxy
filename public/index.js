"use strict";
const form = document.getElementById("uv-form");
const address = document.getElementById("uv-address");
const searchEngine = document.getElementById("uv-search-engine");
const error = document.getElementById("uv-error");
const errorCode = document.getElementById("uv-error-code");
const frame = document.getElementById("uv-frame");
const topbar = document.getElementById("uv-topbar");
const topbarForm = document.getElementById("uv-topbar-form");
const topbarAddress = document.getElementById("uv-topbar-address");
const backBtn = document.getElementById("uv-back");
const forwardBtn = document.getElementById("uv-forward");
const reloadBtn = document.getElementById("uv-reload");
const homeBtn = document.getElementById("uv-home");
const collapseBtn = document.getElementById("uv-collapse");
const expandBtn = document.getElementById("uv-expand");
const connection = new BareMux.BareMuxConnection("/baremux/worker.js");

// --- Wisp endpoint resolution -------------------------------------------
// NOTE: Vercel's serverless functions do not support raw WebSocket
// upgrades, so `wss://<your-app>.vercel.app/wisp/` can never open there.
// Epoxy needs Wisp-over-WebSocket, which is why every link failed with:
//   WebSocketConnectFailed("websocket did not open")
// Fix: try the self-hosted endpoint first (works on Node/VPS hosts like
// Railway, Render, Fly, plain VPS), then fail over to public Wisp servers.
// To use your own server on Vercel, deploy Wisp elsewhere (e.g. a VPS or
// wisp-server-node on Railway) and either:
//   - open the site with `?wisp=wss://your-wisp-host/wisp/`, or
//   - set `localStorage.uv_wisp_url = "wss://your-wisp-host/wisp/"`, or
//   - define `window.WISP_URL` before index.js loads, or
//   - edit PUBLIC_WISP_FALLBACKS below to put your server first.
const PUBLIC_WISP_FALLBACKS = [
	"wss://wisp.mercurywork.shop/",
	"wss://anura.pro/wisp/",
];
const WISP_STORAGE_KEY = "uv_wisp_url";
let cachedWorkingWisp = null;
let transportWisp = null;

function normalizeWispUrl(url) {
	if (typeof url !== "string") return null;
	url = url.trim();
	if (!url) return null;
	if (!/^wss?:\/\//i.test(url)) return null;
	if (!url.endsWith("/")) url += "/";
	return url;
}

function getWispOverride() {
	try {
		const param = new URLSearchParams(location.search).get("wisp");
		const normalized = normalizeWispUrl(param);
		if (normalized) return normalized;
	} catch (err) {}
	try {
		if (typeof window.WISP_URL === "string") {
			const normalized = normalizeWispUrl(window.WISP_URL);
			if (normalized) return normalized;
		}
	} catch (err) {}
	return null;
}

function getStoredWisp() {
	try {
		return normalizeWispUrl(localStorage.getItem(WISP_STORAGE_KEY));
	} catch (err) {
		return null;
	}
}

function setStoredWisp(url) {
	try {
		localStorage.setItem(WISP_STORAGE_KEY, url);
	} catch (err) {}
}

function testWispEndpoint(url, timeoutMs = 4000) {
	return new Promise((resolve) => {
		let settled = false;
		let ws = null;
		const done = (ok) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			try {
				if (ws && ws.readyState === WebSocket.OPEN) ws.close();
				else if (ws) ws.onclose = ws.onerror = ws.onopen = null;
			} catch (err) {}
			resolve(ok);
		};
		const timer = setTimeout(() => done(false), timeoutMs);
		try {
			ws = new WebSocket(url);
		} catch (err) {
			done(false);
			return;
		}
		ws.onopen = () => done(true);
		ws.onerror = () => done(false);
	});
}

function buildWispCandidates() {
	const candidates = [];
	const override = getWispOverride();
	if (override) candidates.push(override);
	const stored = getStoredWisp();
	if (stored) candidates.push(stored);
	// Self-hosted first: fastest + private when running on Node/VPS.
	candidates.push(
		(location.protocol === "https:" ? "wss" : "ws") +
			"://" +
			location.host +
			"/wisp/",
	);
	for (const fallback of PUBLIC_WISP_FALLBACKS) {
		const normalized = normalizeWispUrl(fallback);
		if (normalized) candidates.push(normalized);
	}
	return [...new Set(candidates)];
}

async function resolveWorkingWisp() {
	if (cachedWorkingWisp) {
		// Re-validate cheaply: if the cached server died, fall through.
		if (await testWispEndpoint(cachedWorkingWisp, 2500))
			return cachedWorkingWisp;
		cachedWorkingWisp = null;
	}
	const override = getWispOverride();
	if (override) {
		if (await testWispEndpoint(override)) {
			cachedWorkingWisp = override;
			setStoredWisp(override);
			return override;
		}
		throw new Error(
			`Configured Wisp server unreachable: ${override} (tried ?wisp= / window.WISP_URL override only)`,
		);
	}
	const candidates = buildWispCandidates();
	const failures = [];
	for (const url of candidates) {
		if (await testWispEndpoint(url)) {
			cachedWorkingWisp = url;
			setStoredWisp(url);
			return url;
		}
		failures.push(url);
	}
	throw new Error(`No reachable Wisp server (tried: ${failures.join(", ")})`);
}

async function ensureTransport() {
	const wispUrl = await resolveWorkingWisp();
	// The old code only set the transport once and then reused a broken
	// self-hosted URL forever. Always re-point when the URL changed.
	if (transportWisp !== wispUrl) {
		await connection.setTransport("/epoxy/index.mjs", [{ wisp: wispUrl }]);
		transportWisp = wispUrl;
	} else {
		try {
			if ((await connection.getTransport()) !== "/epoxy/index.mjs") {
				await connection.setTransport("/epoxy/index.mjs", [
					{ wisp: wispUrl },
				]);
			}
		} catch (err) {
			await connection.setTransport("/epoxy/index.mjs", [{ wisp: wispUrl }]);
		}
	}
	return wispUrl;
}

registerSW().catch((err) => {
	error.textContent = "Failed to register service worker.";
	errorCode.textContent = err.toString();
});

let loadTimer = null;
function armLoadTimeout(url) {
	clearTimeout(loadTimer);
	loadTimer = setTimeout(() => {
		try {
			const href = frame.contentWindow
				? frame.contentWindow.location.href
				: "";
			if (href === "about:blank" || href === location.href) {
				error.textContent =
					"Page is taking too long to load. It may be blocked — try reloading or a different URL.";
				errorCode.textContent = url;
			}
		} catch (err) {
		}
	}, 15000);
}

function showTopbar(url) {
	topbar.hidden = false;
	expandBtn.hidden = true;
	document.body.classList.add("has-topbar");
	document.body.classList.remove("topbar-collapsed");
	frame.style.display = "block";
	if (typeof url === "string") topbarAddress.value = url;
}

function collapseTopbar() {
	topbar.hidden = true;
	expandBtn.hidden = false;
	document.body.classList.add("topbar-collapsed");
}

function expandTopbar() {
	topbar.hidden = false;
	expandBtn.hidden = true;
	document.body.classList.remove("topbar-collapsed");
}

function getDecodedUrl() {
	try {
		const href = frame.contentWindow.location.href;
		const prefix = __uv$config.prefix;
		const idx = href.indexOf(prefix);
		if (idx === -1) {
			const src = frame.getAttribute("src") || "";
			const srcIdx = src.indexOf(prefix);
			if (srcIdx === -1) return null;
			return __uv$config.decodeUrl(src.slice(srcIdx + prefix.length));
		}
		return __uv$config.decodeUrl(href.slice(idx + prefix.length));
	} catch (err) {
		return null;
	}
}

function syncTopbarAddress() {
	if (document.activeElement === topbarAddress) return;
	const decoded = getDecodedUrl();
	if (decoded) topbarAddress.value = decoded;
}

async function navigate(rawValue) {
	const input = (rawValue || "").trim();
	if (!input) {
		error.textContent = "Enter a URL or search term first.";
		errorCode.textContent = "";
		return;
	}
	error.textContent = "";
	errorCode.textContent = "";
	try {
		await registerSW();
	} catch (err) {
		error.textContent = "Failed to register service worker.";
		errorCode.textContent = err.toString();
		throw err;
	}
	const url = search(input, searchEngine.value);
	// Vercel (serverless) cannot handle WebSocket upgrades, so the
	// self-hosted /wisp/ endpoint never opens there. Resolve a working
	// (possibly external) Wisp server with failover before navigating.
	let wispUrl;
	try {
		wispUrl = await ensureTransport();
	} catch (err) {
		error.textContent =
			"Failed to connect to the proxy transport. All Wisp servers unreachable — try again or set ?wisp=wss://your-server/wisp/.";
		errorCode.textContent = err.toString();
		throw err;
	}
	frame.src = __uv$config.prefix + __uv$config.encodeUrl(url);
	showTopbar(url);
	armLoadTimeout(url);
}

form.addEventListener("submit", async (event) => {
	event.preventDefault();
	await navigate(address.value);
});

topbarForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	await navigate(topbarAddress.value);
	topbarAddress.blur();
});

backBtn.addEventListener("click", () => {
	try {
		frame.contentWindow.history.back();
	} catch (err) {}
});

forwardBtn.addEventListener("click", () => {
	try {
		frame.contentWindow.history.forward();
	} catch (err) {}
});

reloadBtn.addEventListener("click", () => {
	try {
		frame.contentWindow.location.reload();
	} catch (err) {
		const src = frame.src;
		frame.src = src;
	}
});

homeBtn.addEventListener("click", () => {
	window.location.href = "/";
});

collapseBtn.addEventListener("click", collapseTopbar);
expandBtn.addEventListener("click", expandTopbar);

frame.addEventListener("load", () => {
	clearTimeout(loadTimer);
	syncTopbarAddress();
});
setInterval(() => {
	if (!topbar.hidden) syncTopbarAddress();
}, 1000);
