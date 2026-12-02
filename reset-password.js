// Forgot the owner password? Run:  node reset-password.js
// It clears the password and logs everyone out. Orders, customers, fabrics and prices are not touched.
// The next time the app is opened it asks for a new owner password.
// It can be run while the server is running.
import { db } from './lib/db.js';

const had = db.prepare("SELECT 1 FROM settings WHERE key = 'password'").get();
db.prepare("DELETE FROM settings WHERE key = 'password'").run();
const { changes } = db.prepare('DELETE FROM sessions').run();

console.log(had ? 'Owner password cleared.' : 'No owner password was set.');
console.log(`Logged out ${changes} session(s).`);
console.log('Open the app and create a new owner password.');
