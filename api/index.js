// api/index.js - entry point for Vercel.
// Vercel runs this file as a serverless function for every /api/... request.
// It reuses the same Express app as `npm start`, so the routes are identical:
//   GET  /api/health    POST /api/extract    POST /api/generate
// The website files in /public are served by Vercel directly.
module.exports = require('../server/server.js');
