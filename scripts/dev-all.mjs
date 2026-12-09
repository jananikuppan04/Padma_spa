import { spawn } from "node:child_process";

const children = [];

function start(name, cmd, args) {
  const child = spawn(cmd, args, {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  child.on("exit", (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  children.push(child);
}

start("dev-sync", "node", ["scripts/dev-sync-server.mjs"]);
start("customer-app", "npm", ["--workspace=@padma/customer", "run", "dev"]);
start("owner-app", "npm", ["--workspace=@padma/owner", "run", "dev"]);

function shutdown() {
  for (const child of children) {
    try {
      child.kill();
    } catch {
      // ignore
    }
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
