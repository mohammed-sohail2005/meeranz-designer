// Meeranz Design – order & delivery tracker. Run on your own computer with:  npm start   (or: node server.js)
// On Vercel, api/index.js uses the same request handler instead of this file.
import http from 'node:http';
import { handle } from './lib/app.js';
import { ready } from './lib/db.js';

const PORT = Number(process.env.PORT) || 3000;

await ready; // create / upgrade the database before accepting requests

http.createServer(handle).listen(PORT, () => {
  console.log(`Meeranz Design order tracker running at http://localhost:${PORT}`);
  console.log(`Customer tracking page:              http://localhost:${PORT}/track`);
});
