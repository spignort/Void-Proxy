"use strict";
const stockSW = "/uv/sw.js";

async function registerSW() {
	if (!navigator.serviceWorker) {
		throw new Error("Your browser doesn't support service workers.");
	}

	const registerPromise = navigator.serviceWorker.register(stockSW);
	const timeoutPromise = new Promise((_, reject) =>
		setTimeout(() => reject(new Error("Service worker registration timed out")), 10000)
	);
	const registration = await Promise.race([registerPromise, timeoutPromise]);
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
