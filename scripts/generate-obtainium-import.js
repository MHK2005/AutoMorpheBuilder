#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const {
  buildObtainiumTable,
  REPO,
} = require('../.github/scripts/generate-readme-tables.js');

function extractAppsFromConfig(config, repository) {
  const markdown = buildObtainiumTable(config, repository);
  const apps = [];

  for (const match of markdown.matchAll(/obtainium:\/\/app\/([^)"\s]+)/g)) {
    const decoded = decodeURIComponent(match[1]);
    const parsed = JSON.parse(decoded);
    apps.push({
      id: parsed.id,
      url: parsed.url,
      author: parsed.author,
      app: parsed,
      overrides: [],
    });
  }

  return apps;
}

function buildObtainiumExport(config, repository) {
  return {
    apps: extractAppsFromConfig(config, repository),
    categories: [],
  };
}

function main() {
  const root = path.resolve(__dirname, '..');
  const configPath = path.join(root, 'config.json');
  const outArg = process.argv[2] || 'obtainium-config.json';
  const outPath = path.isAbsolute(outArg) ? outArg : path.join(root, outArg);

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const repository = process.env.GITHUB_REPOSITORY || 'MHK2005/AutoMorpheBuilder' || REPO;
  const payload = buildObtainiumExport(config, repository);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  process.stdout.write(`Wrote ${payload.apps.length} apps to ${outPath}\n`);
}

if (require.main === module) {
  main();
}

module.exports = { extractAppsFromConfig, buildObtainiumExport };
