#!/usr/bin/env node
// Sets the same version in package.json, src-tauri/Cargo.toml and
// src-tauri/tauri.conf.json. The release workflow refuses a tag whose
// version differs from tauri.conf.json, so bump here, commit, then tag.
//
//   pnpm bump 1.2.0

import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("usage: pnpm bump <major.minor.patch>");
  process.exit(1);
}

const edits = [
  ["package.json", /"version": "[^"]+"/, `"version": "${version}"`],
  ["src-tauri/tauri.conf.json", /"version": "[^"]+"/, `"version": "${version}"`],
  ["src-tauri/Cargo.toml", /^version = "[^"]+"/m, `version = "${version}"`],
];

for (const [file, pattern, replacement] of edits) {
  const before = readFileSync(file, "utf8");
  const after = before.replace(pattern, replacement);
  if (before === after) {
    console.error(`${file}: version field not found`);
    process.exit(1);
  }
  writeFileSync(file, after);
  console.log(`${file} -> ${version}`);
}
