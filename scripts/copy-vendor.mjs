import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = join(root, "public");

const jobs = [
	["node_modules/@titaniumnetwork-dev/ultraviolet/dist", "public/uv", ["uv.config.js"]],
	["node_modules/@mercuryworkshop/epoxy-transport/dist", "public/epoxy", []],
	["node_modules/@mercuryworkshop/bare-mux/dist", "public/baremux", []],
];

for (const [srcRel, destRel, exclude] of jobs) {
	const src = join(root, srcRel);
	const dest = join(root, destRel);
	if (!existsSync(src)) {
		console.warn(`copy-vendor: missing ${srcRel}, skipping`);
		continue;
	}
	await mkdir(dest, { recursive: true });
	const entries = await import("node:fs/promises").then((m) =>
		m.readdir(src),
	);
	for (const entry of entries) {
		if (exclude.includes(entry)) continue;
		await cp(join(src, entry), join(dest, entry), { recursive: true });
	}
	console.log(`copy-vendor: ${srcRel} -> ${destRel}`);
}

if (!existsSync(join(pub, "uv", "uv.config.js"))) {
	console.warn("copy-vendor: WARNING public/uv/uv.config.js is missing");
}
