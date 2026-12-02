// Vercel serverless function: every /api/* request is sent here by vercel.json.
// The website itself (public/) is served by Vercel as static files.
import { handle } from '../lib/app.js';

export default handle;
