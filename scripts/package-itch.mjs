import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const appsDir = path.join(repoRoot, 'apps');
const releaseDir = path.join(repoRoot, 'release');

function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function discoverApps() {
  if (!fs.existsSync(appsDir)) {
    throw new Error('apps/ directory does not exist.');
  }
  return fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        fs.existsSync(path.join(appsDir, entry.name, 'package.json')),
    )
    .map((entry) => entry.name)
    .sort();
}

function getExactGitTag(appName) {
  try {
    const appTags = execFileSync(
      'git',
      ['tag', '--points-at', 'HEAD', '--list', `${appName}-v*`, '--sort=-v:refname'],
      {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
    if (appTags.length > 0) {
      const prefix = `${appName}-`;
      return appTags[0].startsWith(prefix)
        ? appTags[0].slice(prefix.length)
        : appTags[0];
    }
  } catch {
    // Ignore git lookup failures and fall back below
  }

  try {
    return execFileSync('git', ['describe', '--tags', '--exact-match'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function normalizeVersionTag(rawVersion) {
  const trimmed = (rawVersion || '').trim();
  if (!trimmed) {
    return '';
  }
  const withPrefix = /^\d/.test(trimmed) ? `v${trimmed}` : trimmed;
  return withPrefix.replace(/[^a-zA-Z0-9._-]/g, '-');
}

function readPackageVersion(appDir) {
  const pkgPath = path.join(appDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return '';
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return typeof pkg.version === 'string' ? pkg.version.trim() : '';
  } catch {
    return '';
  }
}

function resolveVersionTag(appName, appDir, explicitVersion) {
  const raw =
    (explicitVersion || '').trim() ||
    (process.env.RELEASE_VERSION || '').trim() ||
    getExactGitTag(appName) ||
    readPackageVersion(appDir);
  return normalizeVersionTag(raw);
}

function parseCliArgs(argv) {
  let targetArg = null;
  let versionArg = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--version') {
      i += 1;
      if (i >= argv.length) {
        throw new Error('Missing value for --version.');
      }
      versionArg = argv[i].trim();
      continue;
    }
    if (arg.startsWith('--version=')) {
      versionArg = arg.slice('--version='.length).trim();
      continue;
    }
    if (!targetArg) {
      targetArg = arg;
    } else {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }
  }

  return { targetArg, versionArg };
}

function packageApp(appName, explicitVersion = '') {
  const appDir = path.join(appsDir, appName);
  if (!fs.existsSync(appDir)) {
    throw new Error(`App directory does not exist: apps/${appName}`);
  }

  const distDir = path.join(appDir, 'dist');
  const versionTag = resolveVersionTag(appName, appDir, explicitVersion);
  const zipFilename = versionTag
    ? `${appName}-${versionTag}-itch.zip`
    : `${appName}-itch.zip`;
  const zipPath = path.join(releaseDir, zipFilename);

  if (!fs.existsSync(distDir)) {
    throw new Error(
      `apps/${appName}/dist/ directory does not exist. Run the build first.`,
    );
  }

  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`apps/${appName}/dist/index.html is missing.`);
  }

  const indexHtml = fs.readFileSync(indexPath, 'utf8');
  const badAbsoluteRefs = indexHtml.match(/(?:src|href)=["']\/(?!\/)[^"']*["']/gi);
  if (badAbsoluteRefs && badAbsoluteRefs.length > 0) {
    throw new Error(
      `Found root-absolute asset URLs in apps/${appName}/dist/index.html that will break on itch.io: ${badAbsoluteRefs.join(', ')}`,
    );
  }

  const files = collectFiles(distDir);
  if (files.length >= 1000) {
    throw new Error(
      `Too many files in apps/${appName}/dist for itch.io (${files.length} >= 1000).`,
    );
  }

  fs.mkdirSync(releaseDir, { recursive: true });
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  if (process.platform === 'win32') {
    const escapedDist = distDir.replace(/'/g, "''");
    const escapedZip = zipPath.replace(/'/g, "''");
    const psScript = [
      "$ErrorActionPreference = 'Stop'",
      'Add-Type -AssemblyName System.IO.Compression',
      'Add-Type -AssemblyName System.IO.Compression.FileSystem',
      `$distRoot = '${escapedDist}'`,
      `$zipFile = [System.IO.Compression.ZipFile]::Open('${escapedZip}', [System.IO.Compression.ZipArchiveMode]::Create)`,
      'try {',
      '  Get-ChildItem -Path $distRoot -Recurse -File | ForEach-Object {',
      '    $rel = $_.FullName.Substring($distRoot.Length + 1).Replace("\\", "/")',
      '    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zipFile, $_.FullName, $rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null',
      '  }',
      '} finally {',
      '  $zipFile.Dispose()',
      '}',
      `$verify = [System.IO.Compression.ZipFile]::OpenRead('${escapedZip}')`,
      '$entries = $verify.Entries | ForEach-Object { $_.FullName }',
      '$verify.Dispose()',
      'if (-not ($entries -contains "index.html")) { throw "index.html is not at the root of the zip!" }',
      '$entries -join ", "',
    ].join('\n');

    const entryList = execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], {
      encoding: 'utf8',
    }).trim();

    const sizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
    console.log(`✅ [${appName}] itch.io package verified and created: ${zipPath}`);
    if (versionTag) {
      console.log(`   Version tag:    ${versionTag}`);
    }
    console.log(`   Files in dist/: ${files.length} (itch.io cap: 1000)`);
    console.log(`   Archive size:   ${sizeKb} KB`);
    console.log(`   Zip entries:    ${entryList}`);
  } else {
    execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir, stdio: 'inherit' });
    const sizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
    console.log(
      `✅ [${appName}] itch.io package created: ${zipPath} (${versionTag || 'unversioned'}, ${files.length} files, ${sizeKb} KB)`,
    );
  }
}

const { targetArg, versionArg } = parseCliArgs(process.argv.slice(2));
const targets =
  !targetArg || targetArg === '--all' ? discoverApps() : [targetArg];

if (targets.length === 0) {
  throw new Error('No apps found under apps/ to package.');
}

for (const appName of targets) {
  packageApp(appName, versionArg);
}
