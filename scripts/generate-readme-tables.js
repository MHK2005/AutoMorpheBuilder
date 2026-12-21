#!/usr/bin/env node
'use strict';

/**
 * scripts/generate-readme-tables.js — CLI entrypoint for the README table generator.
 *
 * Reads `config.json` (build config) and `README.md`, regenerates:
 *   - "Releases & Obtainium" table between `obtainium-table` markers
 *   - Bulk Import badge + fallback between `obtainium-bulk` markers
 *
 * Modes:
 *   - default: writes updated README.md back to disk.
 *   - --check: diffs generated content against README.md; exits 0 if up to date,
 *     non-zero with a readable diff otherwise.
 */

const fs = require('node:fs');
const path = require('node:path');

const {
  buildObtainiumTable,
  buildObtainiumBulkBlock,
  spliceObtainiumTable,
  spliceObtainiumBulk,
  lineDiff,
  MARKER_OBTAINIUM_BEGIN,
  REPO,
} = require('../.github/scripts/generate-readme-tables.js');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const root = path.resolve(__dirname, '..');
  const configPath = path.join(root, 'config.json');
  const readmePath = path.join(root, 'README.md');

  const config = readJson(configPath);
  const readme = fs.readFileSync(readmePath, 'utf8');

  // Check the source recorded in the README, not the CI event's repository:
  // a fork starts with an upstream README and PRs can run in another repo.
  const recorded = readme.split(`${MARKER_OBTAINIUM_BEGIN}\n`)[1]
    ?.match(/^\[Browse published releases\]\(https:\/\/github\.com\/([^\n)]+)\/releases\)/)?.[1];
  const repository = (!checkOnly && process.env.GITHUB_REPOSITORY) || recorded || REPO;
  if (!/^[a-z\d][a-z\d-]*\/[a-z\d_.-]+$/i.test(repository) || /\/\.{1,2}$/.test(repository)) {
    throw new Error('Expected a GitHub repository in owner/name format.');
  }

  const releases = `[Browse published releases](https://github.com/${repository}/releases) from \`${repository}\`.`;
  const tableBlock = `${releases}\n\n${buildObtainiumTable(config, repository)}`;
  const bulkBlock = buildObtainiumBulkBlock(config, repository);

  let next = spliceObtainiumTable(readme, tableBlock);
  next = spliceObtainiumBulk(next, bulkBlock);

  if (checkOnly) {
    if (next === readme) {
      fs.writeSync(process.stdout.fd, 'README table and bulk block are up to date.\n');
      process.exit(0);
    }
    process.stderr.write('README is OUT OF DATE. Regenerate with:\n');
    process.stderr.write('  node scripts/generate-readme-tables.js\n\n');
    process.stderr.write(lineDiff(next, readme));
    process.stderr.write('\n');
    process.exit(1);
  }

  fs.writeFileSync(readmePath, next);
  process.stdout.write(
    `Regenerated the "Releases & Obtainium" table and bulk block in README.md `
      + `(${Object.keys(config.patch_repos || {}).length} app(s)).\n`,
  );
}

main();
