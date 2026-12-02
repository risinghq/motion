// npm rejects a version it already has, so a tag pushed after a manual
// publish (the first version of a package) skips the upload and the workflow
// still creates its GitHub release.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { name, version } = JSON.parse(readFileSync("package.json", "utf8"));

function published() {
  try {
    const out = execFileSync("npm", ["view", `${name}@${version}`, "version"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out.trim() === version;
  } catch {
    return false;
  }
}

if (published()) {
  console.log(`${name}@${version} is already on npm; skipping the publish.`);
} else {
  execFileSync("npm", ["publish", "--access", "public"], { stdio: "inherit" });
}
