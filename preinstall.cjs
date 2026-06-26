/**
 * Cross-platform preinstall guard (replaces the sh-based preinstall script).
 * Works on Windows, macOS, and Linux — Node.js is the only requirement.
 *
 * 1. Removes package-lock.json / yarn.lock if they were accidentally created.
 * 2. Exits with an error if the caller is not pnpm.
 */

const fs   = require("fs");
const path = require("path");

const root = __dirname;

for (const lockfile of ["package-lock.json", "yarn.lock"]) {
  const fullPath = path.join(root, lockfile);
  try {
    fs.rmSync(fullPath);
    console.log(`Removed stray lockfile: ${lockfile}`);
  } catch {
    // File doesn't exist — nothing to do.
  }
}

const userAgent = process.env.npm_config_user_agent || "";
if (!userAgent.startsWith("pnpm/")) {
  process.stderr.write(
    "\nError: This project requires pnpm.\n" +
    "Install it with:  npm install -g pnpm\n" +
    "Then run:         pnpm install\n\n"
  );
  process.exit(1);
}
