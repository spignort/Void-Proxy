import express from "express";
import app from "../src/app.js";

// Re-export the Express app for Vercel serverless.
// The direct `express` import above ensures Vercel's
// "entrypoint which imports express" detector finds this file.
void express;

export default app;
