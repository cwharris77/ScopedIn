#!/usr/bin/env node
/**
 * Opens the most recently modified Lighthouse HTML report.
 * Run from repo root: node scripts/open-lighthouse-report.js
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const dir = path.join(process.cwd(), 'reports', 'lighthouse');
if (!fs.existsSync(dir)) {
  console.error('No reports directory. Run npm run lighthouse:ci first.');
  process.exit(1);
}

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.report.html'))
  .map((f) => ({ name: f, path: path.join(dir, f), mtime: fs.statSync(path.join(dir, f)).mtime }))
  .sort((a, b) => b.mtime - a.mtime);

if (files.length === 0) {
  console.error('No reports found. Run npm run lighthouse:ci first.');
  process.exit(1);
}

const latest = files[0].path;
try {
  const cmd = process.platform === 'win32' ? `start "" "${latest}"` : `open "${latest}"`;
  execSync(cmd, { stdio: 'inherit' });
  console.log('Opened:', latest);
} catch {
  console.log('Open manually:', path.resolve(latest));
}
