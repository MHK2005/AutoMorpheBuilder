#!/usr/bin/env node
'use strict';

/**
 * generate-readme-tables.js — pure logic for the README table & bulk-import generator.
 *
 * Generates:
 *   1. The Releases & Obtainium table from `config.json patch_repos`
 *   2. The Bulk Import badge + <details> fallback block from `config.json patch_repos`
 */

const REPO = 'MHK2005/AutoMorpheBuilder';
const REPO_AUTHOR = REPO.split('/')[0];
const OBTAINIUM_BADGE_IMG =
  'https://raw.githubusercontent.com/ImranR98/Obtainium/main/assets/graphics/badge_obtainium.png';
const OBTAINIUM_JSON_RAW_URL = `https://raw.githubusercontent.com/${REPO}/main/obtainium_config.json`;

// Map stock package IDs to the installed GmsCore-patched IDs so Obtainium recognizes them.
const PACKAGE_ID_OVERRIDES = {
  'com.google.android.youtube': 'app.morphe.android.youtube',
  'com.google.android.apps.youtube.music': 'app.morphe.android.apps.youtube.music',
};

function resolvePackageId(packageId) {
  return PACKAGE_ID_OVERRIDES[packageId] || packageId;
}

function capitalizeFirst(str) {
  if (typeof str !== 'string' || str.length === 0) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function displayNameFor(entry) {
  if (typeof entry.display_name === 'string' && entry.display_name.length > 0) {
    return entry.display_name;
  }
  return capitalizeFirst(entry.name);
}

function buildAdditionalSettings(name, options = {}) {
  const apkFilterRegEx = options.apkFilterRegEx ?? '';
  return {
    includePrereleases: false,
    fallbackToOlderReleases: true,
    filterReleaseTitlesByRegEx: `^${name}`,
    filterReleaseNotesByRegEx: '',
    verifyLatestTag: false,
    sortMethodChoice: 'date',
    useLatestAssetDateAsReleaseDate: false,
    releaseTitleAsVersion: false,
    trackOnly: false,
    versionExtractionRegEx: '',
    matchGroupToUse: '',
    versionDetection: true,
    releaseDateAsVersion: false,
    useVersionCodeAsOSVersion: false,
    apkFilterRegEx,
    invertAPKFilter: false,
    autoApkFilterByArch: true,
    appName: '',
    appAuthor: '',
    shizukuPretendToBeGooglePlay: false,
    allowInsecure: false,
    exemptFromBackgroundUpdates: false,
    skipUpdateNotifications: false,
    about: '',
    refreshBeforeDownload: false,
    includeZips: false,
    zippedApkFilterRegEx: '',
  };
}

function obtainiumAppObject(packageId, entry, repository = REPO, options = {}) {
  const resolvedId = resolvePackageId(packageId);
  const displayName = displayNameFor(entry);
  const settings = buildAdditionalSettings(entry.name, options);
  const outer = {
    id: resolvedId,
    url: options.includeReleasesPath === false
      ? `https://github.com/${repository}`
      : `https://github.com/${repository}/releases`,
    author: repository.split('/')[0],
    name: displayName,
    additionalSettings: JSON.stringify(settings),
  };
  if (options.includePreferredApkIndex !== false) {
    outer.preferredApkIndex = 0;
  }
  return outer;
}

function obtainiumUrlFor(packageId, name, displayName, repository = REPO) {
  const outer = obtainiumAppObject(packageId, { name, display_name: displayName }, repository, {
    includeReleasesPath: true,
    includePreferredApkIndex: true,
    apkFilterRegEx: '',
  });
  const encoded = encodeURIComponent(JSON.stringify(outer));
  return `https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/${encoded}`;
}

function obtainiumRow(packageId, entry, repository) {
  const displayName = displayNameFor(entry);
  const url = obtainiumUrlFor(packageId, entry.name, displayName, repository);
  const linkHtml = `<a href="${url}"><img src="${OBTAINIUM_BADGE_IMG}" alt="Add to Obtainium" height="50"></a>`;
  return `| ${displayName} | \`^${entry.name}\` | ${linkHtml} |`;
}

function buildObtainiumTable(config, repository = REPO) {
  const patchRepos = config.patch_repos || {};
  const appIds = Object.keys(patchRepos);
  const header = '| App | Release Tag Filter | Add to Obtainium |';
  const separator = '|-----|--------------------|------------------|';
  const body = appIds.map((id) => obtainiumRow(id, patchRepos[id], repository));
  return [header, separator, ...body].join('\n');
}

function buildObtainiumBulkUrl(config, repository = REPO) {
  const patchRepos = config.patch_repos || {};
  const apps = Object.keys(patchRepos).map((id) =>
    obtainiumAppObject(id, patchRepos[id], repository, {
      includeReleasesPath: false,
      includePreferredApkIndex: false,
      apkFilterRegEx: '\\.apk$',
    }),
  );
  const encoded = encodeURIComponent(JSON.stringify(apps));
  return `https://apps.obtainium.imranr.dev/redirect?r=obtainium://apps/${encoded}`;
}

function buildObtainiumBulkBlock(config, repository = REPO) {
  const patchRepos = config.patch_repos || {};
  const apps = Object.keys(patchRepos).map((id) =>
    obtainiumAppObject(id, patchRepos[id], repository, {
      includeReleasesPath: false,
      includePreferredApkIndex: false,
      apkFilterRegEx: '\\.apk$',
    }),
  );
  
  // Direct obtainium://apps/ scheme avoids redirector truncation on 10-app payloads.
  const directBulkUrl = `obtainium://apps/${encodeURIComponent(JSON.stringify(apps))}`;
  const jsonUrl = `https://raw.githubusercontent.com/${repository}/main/obtainium_config.json`;

  return [
    `<a href="${directBulkUrl}"><img src="${OBTAINIUM_BADGE_IMG}" alt="Add to Obtainium" height="100"></a>`,
    '',
    '<details>',
    '<summary>If the button does not work (Manual Import)</summary><br>',
    '',
    '<ol>',
    `<li>Open the <a href="${jsonUrl}">raw obtainium_config.json file</a>, then save/download it from your browser menu (<strong>⋮ → Download</strong> or <strong>Save page</strong>).</li>`,
    '<li>Open Obtainium, then go to Settings → <strong>Import/Export</strong>.</li>',
    '<li>Tap <strong>Obtainium Import</strong> and select the saved JSON file.</li>',
    '</ol>',
    '</details>',
  ].join('\n');
}


/* ------------------------------------------------------------------ */
/* Marker-based splice into README.md                                  */
/* ------------------------------------------------------------------ */

const MARKER_OBTAINIUM_BEGIN = '<!-- BEGIN AUTOGENERATED: obtainium-table -->';
const MARKER_OBTAINIUM_END = '<!-- END AUTOGENERATED: obtainium-table -->';

const MARKER_BULK_BEGIN = '<!-- BEGIN AUTOGENERATED: obtainium-bulk -->';
const MARKER_BULK_END = '<!-- END AUTOGENERATED: obtainium-bulk -->';

function spliceBetweenMarkers(readmeText, beginMarker, endMarker, content) {
  const block = new RegExp(`${beginMarker}[\\s\\S]*?${endMarker}`);
  if (!block.test(readmeText)) {
    throw new Error(`README is missing marker pair:\n  ${beginMarker}\n  ${endMarker}`);
  }
  return readmeText.replace(block, () => `${beginMarker}\n${content}\n${endMarker}`);
}

function spliceObtainiumTable(readmeText, obtainiumTable) {
  return spliceBetweenMarkers(readmeText, MARKER_OBTAINIUM_BEGIN, MARKER_OBTAINIUM_END, obtainiumTable);
}

function spliceObtainiumBulk(readmeText, bulkBlock) {
  return spliceBetweenMarkers(readmeText, MARKER_BULK_BEGIN, MARKER_BULK_END, bulkBlock);
}

function lineDiff(expected, actual) {
  const e = expected.split('\n');
  const a = actual.split('\n');
  const max = Math.max(e.length, a.length);
  const out = [];
  let mismatches = 0;
  for (let i = 0; i < max; i++) {
    const el = e[i] ?? '<EOF>';
    const al = a[i] ?? '<EOF>';
    if (el !== al) {
      mismatches++;
      if (out.length < 200) {
        out.push(`@@ line ${i + 1} @@\n  - ${el}\n  + ${al}`);
      }
    }
  }
  if (out.length === 0) return 'no line-level differences found';
  const header = `${mismatches} line(s) differ (showing up to 200):`;
  return [header, ...out].join('\n');
}

module.exports = {
  capitalizeFirst,
  resolvePackageId,
  displayNameFor,
  buildAdditionalSettings,
  obtainiumAppObject,
  obtainiumUrlFor,
  obtainiumRow,
  buildObtainiumTable,
  buildObtainiumBulkUrl,
  buildObtainiumBulkBlock,
  spliceBetweenMarkers,
  spliceObtainiumTable,
  spliceObtainiumBulk,
  lineDiff,
  MARKER_OBTAINIUM_BEGIN,
  MARKER_OBTAINIUM_END,
  MARKER_BULK_BEGIN,
  MARKER_BULK_END,
  REPO,
  REPO_AUTHOR,
  OBTAINIUM_BADGE_IMG,
  OBTAINIUM_JSON_RAW_URL,
  PACKAGE_ID_OVERRIDES,
};
