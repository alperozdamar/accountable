// PreToolUse hook: stops the agent from editing .env, which holds real keys and stays out of the repo.
// .env.example is the committed template, so that one stays editable.
import path from "node:path";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (chunk) => (data += chunk));
  process.stdin.on("end", () => resolve(data || "{}"));
}));

const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
if (typeof target === "string") {
  const name = path.basename(target);
  if ((name === ".env" || name.startsWith(".env.")) && name !== ".env.example") {
    console.error(`Blocked: ${name} holds real keys and must not be edited by the agent. Ask the person to change it.`);
    process.exit(2);
  }
}
