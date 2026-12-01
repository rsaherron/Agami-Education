import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const distDir = path.join(projectRoot, 'dist');
const releaseDir = path.join(projectRoot, 'release');
const zipPath = path.join(releaseDir, 'spelling-hello-world-itch.zip');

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

if (!fs.existsSync(distDir)) {
  throw new Error('dist/ directory does not exist. Run "npm run build" first.');
}

const indexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  throw new Error('dist/index.html is missing.');
}

const indexHtml = fs.readFileSync(indexPath, 'utf8');
const badAbsoluteRefs = indexHtml.match(/(?:src|href)=["']\/(?!\/)[^"']*["']/gi);
if (badAbsoluteRefs && badAbsoluteRefs.length > 0) {
  throw new Error(
    `Found root-absolute asset URLs in dist/index.html that will break on itch.io: ${badAbsoluteRefs.join(', ')}`,
  );
}

const files = collectFiles(distDir);
if (files.length >= 1000) {
  throw new Error(`Too many files for itch.io (${files.length} >= 1000).`);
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
  console.log(`✅ itch.io package verified and created: ${zipPath}`);
  console.log(`   Files in dist/: ${files.length} (itch.io cap: 1000)`);
  console.log(`   Archive size:   ${sizeKb} KB`);
  console.log(`   Zip entries:    ${entryList}`);
} else {
  execFileSync('zip', ['-r', zipPath, '.'], { cwd: distDir, stdio: 'inherit' });
  const sizeKb = (fs.statSync(zipPath).size / 1024).toFixed(1);
  console.log(`✅ itch.io package created: ${zipPath} (${files.length} files, ${sizeKb} KB)`);
}
