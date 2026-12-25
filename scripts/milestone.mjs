import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { currentMilestoneId } from "./version.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = path.join(ROOT, "versions/versions.json");

function arg(name) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf(name);
  if (i === -1) return "";
  const parts = [];
  for (let j = i + 1; j < argv.length && !argv[j].startsWith("--"); j++) parts.push(argv[j]);
  return parts.join(" ");
}

const name = arg("--name").trim();
if (!name) {
  console.error('Pass a name: npm run milestone -- --name "…"');
  process.exit(1);
}

const registry = JSON.parse(fs.readFileSync(REGISTRY, "utf8"));
const current = registry.milestones.find((item) => item.id === registry.currentMilestone);
if (!current) {
  throw new Error(`Current milestone ${registry.currentMilestone} is missing from the registry`);
}

const nextId = currentMilestoneId();
if (current.id === nextId) {
  console.error(`Active milestone is already ${nextId}. Stop here and say what the next slice should be.`);
  process.exit(1);
}
if (registry.milestones.some((item) => item.id === nextId)) {
  console.error(`Milestone ${nextId} already exists.`);
  process.exit(1);
}

current.status = "complete";
registry.milestones.push({ id: nextId, name, status: "active", builds: [] });
registry.currentMilestone = nextId;
fs.writeFileSync(REGISTRY, `${JSON.stringify(registry, null, 2)}\n`);
console.log(`Wrapped ${current.id}. Next: ${nextId} — ${name}`);
