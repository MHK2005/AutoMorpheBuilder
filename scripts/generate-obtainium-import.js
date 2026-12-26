#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { execFileSync } = require('node:child_process');
const {
  buildObtainiumTable,
  MARKER_OBTAINIUM_BEGIN,
  REPO,
} = require('../.github/scripts/generate-readme-tables.js');

function isValidRepoSlug(value) {
  return typeof value === 'string'
    && /^[a-z\d][a-z\d-]*\/[a-z\d_.-]+$/i.test(value)
    && !/\/\.{1,2}$/.test(value);
}

function readRepoFromReadme(root) {
  const readmePath = path.join(root, 'README.md');
  if (!fs.existsSync(readmePath)) return null;
  const readme = fs.readFileSync(readmePath, 'utf8');
  const recorded = readme
    .split(`${MARKER_OBTAINIUM_BEGIN}\n`)[1]
    ?.match(/^\[Browse published releases\]\(https:\/\/github\.com\/([^\n)]+)\/releases\)/)?.[1];
  return isValidRepoSlug(recorded) ? recorded : null;
}

function readRepoFromGitRemote(root) {
  try {
    const remoteUrl = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const match = remoteUrl.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/i);
    const slug = match ? match[1] : null;
    return isValidRepoSlug(slug) ? slug : null;
  } catch {
    return null;
  }
}

function extractAppsFromConfig(config, repository) {
  const markdown = buildObtainiumTable(config, repository);
  const apps = [];

  for (const match of markdown.matchAll(/obtainium:\/\/app\/([^)"\s]+)/g)) {
    const decoded = decodeURIComponent(match[1]);
    apps.push(JSON.parse(decoded));
  }

  return apps;
}

function buildObtainiumExport(config, repository, categories = {}) {
  const rawApps = extractAppsFromConfig(config, repository);
  return toObtainiumExport(rawApps, categories);
}

function toObtainiumExport(entries, categories = {}) {
  const now = new Date().toISOString();
  return {
    schemaVersion: 2,
    exportedAt: now,
    appVersion: "1.7.6",
    apps: entries.map((entry) => {
      const src = entry.app ?? entry;
      const parsedSettings =
        typeof src.additionalSettings === "string"
          ? JSON.parse(src.additionalSettings)
          : (src.additionalSettings ?? {});

      const additionalSettings = JSON.stringify({
        includePrereleases: false,
        includeDrafts: false,
        fallbackToOlderReleases: true,
        filterReleaseTitlesByRegEx: "",
        invertReleaseTitlesFilter: false,
        filterReleaseNotesByRegEx: "",
        invertReleaseNotesFilter: false,
        verifyLatestTag: false,
        sortMethodChoice: "date",
        useLatestAssetDateAsReleaseDate: false,
        versionSource: "source",
        versionExtractionRegEx: "",
        matchGroupToUse: "",
        apkFilterRegEx: "",
        invertAPKFilter: false,
        autoApkFilterByArch: true,
        includeZips: false,
        zippedApkFilterRegEx: "",
        includeTarballs: false,
        tarballedApkFilterRegEx: "",
        minimumUpdateAgeDays: "",
        exemptFromBackgroundUpdates: false,
        skipUpdateNotifications: false,
        refreshBeforeDownload: false,
        detectionDateAsReleaseDate: false,
        trackOnly: false,
        appName: "",
        appAuthor: "",
        installerMode: "",
        shizukuPretendToBeGooglePlay: false,
        allowInsecure: false,
        allowedSigningCertHashes: "",
        about: "",
        updateHealthStaleRelease: "",
        updateHealthStaleVersion: "",
        updateHealthFailedChecks: "",
        updateHealthArchived: "",
        updateHealthFilteredReleases: "",
        updateHealthMissingCertHash: "",
        updateHealthMultipleApks: "",
        releaseDateAsVersion: false,
        releaseTitleAsVersion: false,
        installedVersionMatch: "name",
        versionDetection: true,
        useVersionCodeAsOSVersion: false,
        ...parsedSettings,
      });

      return {
        id: src.id,
        url: src.url,
        author: src.author ?? "MHK2005",
        name: src.name,
        installedVersion: null,
        latestVersion: "",
        apkUrls: "[]",
        otherAssetUrls: "[]",
        preferredApkIndex: src.preferredApkIndex ?? 0,
        additionalSettings,
        lastUpdateCheck: null,
        pinned: false,
        disabled: false,
        categories: [],
        releaseDate: null,
        changeLog: "",
        releaseUrl: "",
        overrideSource: null,
        allowIdChange: true,
        pendingRepoRenameUrl: null,
        apkSizeBytes: null,
        latestVersionChangedAt: null,
        consecutiveFailedChecks: 0,
        isArchived: false,
        newerReleasesFilteredOut: 0,
        updateHealthEnabled: true,
        updateHealthDismissedVersion: null,
        skippedVersion: null,
      };
    }),
    settings: {
      categories: JSON.stringify(categories),
    },
  };
}

function main() {
  const root = path.resolve(__dirname, '..');
  const configPath = path.join(root, 'config.json');
  const outArg = process.argv[2] || 'obtainium-config.json';
  const outPath = path.isAbsolute(outArg) ? outArg : path.join(root, outArg);

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const readmeRepo = readRepoFromReadme(root);
  const gitRepo = readRepoFromGitRemote(root);
  const repository =
    (isValidRepoSlug(process.env.GITHUB_REPOSITORY) && process.env.GITHUB_REPOSITORY)
    || readmeRepo
    || gitRepo
    || REPO;
  const payload = buildObtainiumExport(config, repository, config.categories || {});

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  process.stdout.write(`Wrote ${payload.apps.length} apps to ${outPath}\n`);
}

if (require.main === module) {
  main();
}

module.exports = { extractAppsFromConfig, buildObtainiumExport, toObtainiumExport };
