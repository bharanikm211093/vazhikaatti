// Vercel entry point (optional live demo): the same server as `npm start`, run as a function.
// Bundles, fonts and data are served from Vercel's CDN (see vercel.json and tools/vercel-static.mjs).
process.env.VERCEL ??= "1";
export default (await import("../server/server.js")).default;
