// npm run seed: reset the database to the sample data.
import { checkTools, run } from "./lib.mjs";

const command = process.argv[2];
if (command !== "seed") {
  console.error("Usage: node scripts/data.mjs seed");
  process.exit(1);
}

checkTools();
if ((await run("uv", ["sync"])) !== 0) process.exit(1);
process.exit(await run("uv", ["run", "python", "-m", "backend.seed"]));
