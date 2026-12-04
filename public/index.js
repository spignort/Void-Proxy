"use strict";
const form = document.getElementById("uv-form");
const address = document.getElementById("uv-address");
const searchEngine = document.getElementById("uv-search-engine");
const error = document.getElementById("uv-error");
const errorCode = document.getElementById("uv-error-code");
const loading = document.getElementById("uv-loading");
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

let swRegistered = false;
registerSW().then(() => { swRegistered = true; }).catch((err) => {
	swRegistered = false;
	error.textContent = "Service worker registration failed.";
	errorCode.textContent =
		"On mobile, access this proxy over HTTPS, or open http://localhost:8080/ directly on this device.\n" +
		err.toString();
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
	}, 30000);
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

function getWispUrl() {
	const configured = (window.__VOID_WISP_URL__ || "").trim();
	if (configured) return configured;
	return (
		(location.protocol === "https:" ? "wss" : "ws") +
		"://" +
		location.host +
		"/wisp/"
	);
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
	loading.hidden = false;
	try {
		await registerSW();
		swRegistered = true;
	} catch (err) {
		swRegistered = false;
		error.textContent = "Service worker registration failed.";
		errorCode.textContent =
			"On mobile, access this proxy over HTTPS, or open http://localhost:8080/ directly on this device.\n" +
			err.toString();
		return;
	}
	const url = search(input, searchEngine.value);
	const wispUrl = getWispUrl();
	try {
		if ((await connection.getTransport()) !== "/epoxy/index.mjs") {
			await connection.setTransport("/epoxy/index.mjs", [
				{ wisp: wispUrl },
			]);
		}
	} catch (err) {
		error.textContent = "Failed to connect to the proxy transport.";
		const hint =
			(window.__VOID_WISP_URL__ || "").trim() === ""
				? "\n\nNo external Wisp is configured. Static hosts like Vercel cannot run /wisp/; set WISP_URL to a wss:// Wisp server and redeploy."
				: "";
		errorCode.textContent = `${err}\nWisp: ${wispUrl}${hint}`;
		loading.hidden = true;
		return;
	}
	frame.src = __uv$config.prefix + __uv$config.encodeUrl(url);
	showTopbar(url);
	armLoadTimeout(url);
	loading.hidden = false;
	error.textContent = "";
	errorCode.textContent = "";
}

function handleSubmit(inputElement) {
	return async (event) => {
		event.preventDefault();
		try {
			await navigate(inputElement.value);
		} catch (err) {
			error.textContent = "Navigation failed.";
			errorCode.textContent = err?.toString() ?? String(err);
			loading.hidden = true;
		}
		return false;
	};
}

form.addEventListener("submit", handleSubmit(address));

topbarForm.addEventListener("submit", async (event) => {
	event.preventDefault();
	try {
		await navigate(topbarAddress.value);
	} catch (err) {
		error.textContent = "Navigation failed.";
		errorCode.textContent = err?.toString() ?? String(err);
		loading.hidden = true;
	}
	topbarAddress.blur();
	return false;
});

// Backup: handle Enter key directly on inputs
address.addEventListener("keydown", (event) => {
	if (event.key === "Enter") {
		event.preventDefault();
		event.stopImmediatePropagation();
		navigate(address.value).catch((err) => {
			error.textContent = "Navigation failed.";
			errorCode.textContent = err?.toString() ?? String(err);
			loading.hidden = true;
		});
	}
});

topbarAddress.addEventListener("keydown", (event) => {
	if (event.key === "Enter") {
		event.preventDefault();
		event.stopImmediatePropagation();
		navigate(topbarAddress.value).catch((err) => {
			error.textContent = "Navigation failed.";
			errorCode.textContent = err?.toString() ?? String(err);
			loading.hidden = true;
		});
	}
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
	loading.hidden = true;
});
setInterval(() => {
	if (!topbar.hidden) syncTopbarAddress();
}, 1000);
