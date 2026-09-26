"use strict";
const stockSW = "/uv/sw.js";
const swAllowedHostnames = ["localhost", "127.0.0.1"];
async function registerSW() {
	if (!navigator.serviceWorker) {
		if (
			location.protocol !== "https:" &&
			!swAllowedHostnames.includes(location.hostname)
		)
			throw new Error("Service workers cannot be registered without https.");
		throw new Error("Your browser doesn't support service workers.");
	}
	const registration = await navigator.serviceWorker.register(stockSW);
	const worker =
		registration.installing || registration.waiting || registration.active;
	if (worker && worker.state !== "activated") {
		await new Promise((resolve) => {
			const timeout = setTimeout(resolve, 5000);
			const onChange = () => {
				if (worker.state === "activated") {
					clearTimeout(timeout);
					worker.removeEventListener("statechange", onChange);
					resolve();
				}
			};
			worker.addEventListener("statechange", onChange);
		});
	}
	return registration;
}
