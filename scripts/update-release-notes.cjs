const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const changelog = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
const packageVersion = require(path.join(root, "package.json")).version;
const releases = [];
let current;

for (const line of changelog.split(/\r?\n/)) {
  const heading = /^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})$/.exec(line);
  if (heading) {
    const date = new Date(`${heading[2]}T00:00:00Z`);
    if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== heading[2]) {
      throw new Error(`Invalid release date: ${heading[2]}`);
    }
    current = { version: heading[1], date: heading[2], changes: [] };
    releases.push(current);
  } else if (line.startsWith("- ") && current) {
    const change = line.slice(2).trim();
    if (!change) throw new Error("Release notes cannot be empty.");
    current.changes.push(change);
  } else if (line.trim() && line !== "# Changelog") {
    throw new Error(`Unsupported changelog line: ${line}`);
  }
}

if (!releases.length || releases.some(release => !release.changes.length)) {
  throw new Error("Each release needs at least one change.");
}
for (let i = 1; i < releases.length; i++) {
  const newer = releases[i - 1].version.split(".").map(Number);
  const older = releases[i].version.split(".").map(Number);
  const comparison = newer.findIndex((part, index) => part !== older[index]);
  if (comparison < 0 || newer[comparison] < older[comparison] || releases[i - 1].date < releases[i].date) {
    throw new Error("Releases must be in newest-first version and date order.");
  }
}
if (releases[0].version !== packageVersion) {
  throw new Error("The latest changelog version must match package.json.");
}

const output = `// Generated from CHANGELOG.md. Run npm run releases:build after editing it.\nwindow.OPENPUBLISHER_RELEASES = ${JSON.stringify(releases, null, 2)};\n`;
const destination = path.join(root, "release-notes.js");
const indexPath = path.join(root, "index.html");
const index = fs.readFileSync(indexPath, "utf8");
let versionedIndex = index;
for (const asset of ["styles.css", "release-notes.js", "app.js"]) {
  const escaped = asset.replace(/\./g, "\\.");
  const pattern = new RegExp(`((?:src|href)=")${escaped}(?:\\?v=[^"]*)?(")`, "g");
  if ([...index.matchAll(pattern)].length !== 1) {
    throw new Error(`Expected exactly one reference to ${asset} in index.html.`);
  }
  versionedIndex = versionedIndex.replace(pattern, `$1${asset}?v=${packageVersion}$2`);
}
if (process.argv.includes("--check")) {
  if (!fs.existsSync(destination) || fs.readFileSync(destination, "utf8").replace(/\r\n/g, "\n") !== output) {
    throw new Error("release-notes.js is out of date. Run npm run releases:build.");
  }
  if (index !== versionedIndex) {
    throw new Error("index.html asset versions are out of date. Run npm run releases:build.");
  }
} else {
  fs.writeFileSync(destination, output);
  if (index !== versionedIndex) fs.writeFileSync(indexPath, versionedIndex);
}
