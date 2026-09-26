"use strict";
function search(input, template) {
	input = (input || "").trim();
	if (!input) return template.replace("%s", "");
	try {
		const url = new URL(input);
		if (url.protocol === "http:" || url.protocol === "https:")
			return url.toString();
	} catch (err) {}
	try {
		const url = new URL(`https://${input}`);
		if (isNavigableHost(url.hostname)) return url.toString();
	} catch (err) {}
	try {
		const url = new URL(`http://${input}`);
		if (isNavigableHost(url.hostname)) return url.toString();
	} catch (err) {}
	return template.replace("%s", encodeURIComponent(input));
}

function isNavigableHost(hostname) {
	if (hostname.includes(".")) return true;
	if (hostname === "localhost") return true;
	if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) return true;
	if (hostname.includes(":")) return true;
	return false;
}
