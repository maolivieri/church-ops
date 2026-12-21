/**
 * Set a leader's password (R21). The password is typed at a hidden prompt —
 * never passed as an argument, so it stays out of shell history and process lists.
 * Usage: npm run db:set-password -- leader@example.org
 * Uses DATABASE_URL when set, otherwise the local PGlite folder.
 */
import { getDb } from "../src/db/client";
import { setLeaderPassword } from "../src/data/repo";
import { normalizeEmail } from "../src/domain/access";
import { passwordProblem } from "../src/domain/password";

/** Read a line from the terminal without echoing it. */
function askHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          return reject(new Error("Cancelled."));
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const [email, ...extra] = process.argv.slice(2);
if (!email || !email.includes("@") || extra.length > 0) {
  console.error("Usage: npm run db:set-password -- leader@example.org");
  console.error("The password is asked for at a hidden prompt; do not pass it as an argument.");
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error("This script needs an interactive terminal to ask for the password without showing it.");
  process.exit(1);
}

const password = await askHidden("New password: ");
const problem = passwordProblem(password);
if (problem) {
  console.error(problem);
  process.exit(1);
}
if ((await askHidden("Repeat the password: ")) !== password) {
  console.error("The passwords do not match.");
  process.exit(1);
}

const done = await setLeaderPassword(await getDb(), normalizeEmail(email), password);
if (!done) {
  console.error(`${normalizeEmail(email)} is not a leader. Add it first with: npm run db:add-leader -- ${email}`);
  process.exit(1);
}
console.log(`Password set for ${normalizeEmail(email)}. Their other sessions were ended.`);
process.exit(0);
