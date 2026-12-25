import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { berlinToday, currentMilestoneId } from "./version.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = "versions/versions.json";
const DIST = "apps/web/dist";

function arg(name) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf(name);
  if (i === -1) return "";
  const parts = [];
  for (let j = i + 1; j < argv.length && !argv[j].startsWith("--"); j++) parts.push(argv[j]);
  return parts.join(" ");
}

const notes = (arg("--notes") || arg("--name")).trim();
if (!notes) {
  console.error('Pass notes: npm run snapshot -- --notes "…"');
  process.exit(1);
}

const registryPath = path.join(ROOT, REGISTRY);
const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
const milestone = registry.milestones.find((item) => item.id === registry.currentMilestone);
if (!milestone) {
  throw new Error(`Current milestone ${registry.currentMilestone} is missing from the registry`);
}

const weekId = currentMilestoneId();
if (milestone.id !== weekId) {
  console.error(`Today is ${weekId}. The active milestone is ${milestone.id}. Snapshot refused.`);
  process.exit(1);
}

const release = milestone.builds.reduce((max, build) => Math.max(max, Number(build.seq) || 0), 0) + 1;
const id = `${milestone.id}.${release}`;
const date = berlinToday().iso;

console.log("Building @grok-manager/web …");
execSync("npm run build -w @grok-manager/web", { cwd: ROOT, stdio: "inherit" });

const src = path.join(ROOT, DIST);
const dest = path.join(ROOT, "versions", id);
if (!fs.existsSync(path.join(src, "index.html"))) {
  throw new Error(`${DIST} is missing index.html`);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
milestone.builds.push({ id, date, seq: release, notes });
fs.writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
console.log(`Snapshot ${id}`);
