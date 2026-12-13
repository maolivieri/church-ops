/**
 * Allow an e-mail to sign in as a leader (R11). Safe to repeat.
 * Usage: npm run db:add-leader -- leader@example.org
 * Uses DATABASE_URL when set, otherwise the local PGlite folder.
 */
import { getDb } from "../src/db/client";
import { addLeader } from "../src/data/repo";
import { normalizeEmail } from "../src/domain/access";

const email = process.argv[2];
if (!email || !email.includes("@")) {
  console.error("Usage: npm run db:add-leader -- leader@example.org");
  process.exit(1);
}
const leader = await addLeader(await getDb(), normalizeEmail(email));
console.log(`Leader allowed: ${leader.email}`);
process.exit(0);
