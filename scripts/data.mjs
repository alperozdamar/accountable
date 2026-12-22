// npm run seed: reset the database to the sample data.
import { strippedEnv } from "./env.mjs";
import { checkTools, run } from "./lib.mjs";

const command = process.argv[2];
if (command !== "seed") {
  console.error("Usage: node scripts/data.mjs seed");
  process.exit(1);
}

checkTools();
if ((await run("uv", ["sync"])) !== 0) process.exit(1);
// The seed only ever touches the local SQLite file, so it never gets the database or Supabase
// settings, even if a real .env or the shell has them.
process.exit(await run("uv", ["run", "python", "-m", "backend.seed"], { env: strippedEnv() }));
