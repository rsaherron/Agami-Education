import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const appsDir = path.join(repoRoot, 'apps');
const releaseDir = path.join(repoRoot, 'release');

const DEFAULT_APP = 'spelling-bee';
const isWindows = process.platform === 'win32';

function printUsage() {
  console.log(`Usage:
  node scripts/publish-itch.mjs [app] [options]

Arguments:
  app                  App directory under apps/ (default: "${DEFAULT_APP}")

Options:
  --dry-run            Validate config, archive, and butler without uploading
  --skip-build         Skip building the app and running scripts/package-itch.mjs
  --user <username>    Override itch.io username (or set ITCH_USER)
  --project <slug>     Override itch.io project slug (or set ITCH_PROJECT)
  --channel <name>     Override itch.io channel (or set ITCH_CHANNEL)
  --version <ver>      Override --userversion (default: apps/<app>/package.json version)
  -h, --help           Show this help message

Environment variables:
  ITCH_USER            Override itchUser from apps/<app>/itch.config.json
  ITCH_PROJECT         Override itchProject from apps/<app>/itch.config.json
  ITCH_CHANNEL         Override channel from apps/<app>/itch.config.json
  BUTLER_PATH          Explicit path to the butler executable
  BUTLER_API_KEY       itch.io API key for non-interactive/CI publishing (never printed)
`);
}

function parseArgs(argv) {
  const options = {
    app: null,
    dryRun: false,
    skipBuild: false,
    user: '',
    project: '',
    channel: '',
    version: '',
    help: false,
  };

  const valueFlags = new Set(['--user', '--project', '--channel', '--version']);

  for (let i = 0; i < argv.length; i += 1) {
    const rawArg = argv[i];

    if (rawArg === '-h' || rawArg === '--help') {
      options.help = true;
      continue;
    }
    if (rawArg === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    if (rawArg === '--skip-build') {
      options.skipBuild = true;
      continue;
    }

    const eqIndex = rawArg.indexOf('=');
    const flag = eqIndex !== -1 ? rawArg.slice(0, eqIndex) : rawArg;

    if (valueFlags.has(flag)) {
      let value;
      if (eqIndex !== -1) {
        value = rawArg.slice(eqIndex + 1);
      } else {
        i += 1;
        if (i >= argv.length || argv[i].startsWith('-')) {
          throw new Error(`Missing value for option ${flag}. Run with --help for usage.`);
        }
        value = argv[i];
      }

      const key = flag.slice(2);
      options[key] = value.trim();
      continue;
    }

    if (rawArg.startsWith('-')) {
      throw new Error(`Unknown option: ${rawArg}. Run with --help for usage.`);
    }

    if (options.app !== null) {
      throw new Error(
        `Unexpected extra positional argument "${rawArg}". Only one <app> name is accepted.`,
      );
    }
    options.app = rawArg.trim();
  }

  if (!options.app) {
    options.app = DEFAULT_APP;
  }

  return options;
}

function readJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing ${label}: ${path.relative(repoRoot, filePath)}`);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(
      `Failed to parse ${label} (${path.relative(repoRoot, filePath)}): ${error.message}`,
    );
  }
}

function isExecutableFile(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return false;
    }
    if (!isWindows) {
      fs.accessSync(filePath, fs.constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

function locateButler() {
  const binaryName = isWindows ? 'butler.exe' : 'butler';
  const checked = [];

  // 1. Explicit BUTLER_PATH environment variable
  const envPath = (process.env.BUTLER_PATH || '').trim();
  if (envPath) {
    const resolvedEnv = path.isAbsolute(envPath)
      ? envPath
      : path.resolve(repoRoot, envPath);
    checked.push(`BUTLER_PATH (${resolvedEnv})`);

    if (isExecutableFile(resolvedEnv)) {
      return { path: resolvedEnv, source: 'BUTLER_PATH', checked };
    }
    const nestedInDir = path.join(resolvedEnv, binaryName);
    if (isExecutableFile(nestedInDir)) {
      return { path: nestedInDir, source: 'BUTLER_PATH', checked };
    }
    return {
      path: null,
      source: null,
      checked,
      envPathInvalid: resolvedEnv,
    };
  }

  // 2. Repo-local .tools/butler/
  const localButler = path.join(repoRoot, '.tools', 'butler', binaryName);
  checked.push(path.relative(repoRoot, localButler));
  if (isExecutableFile(localButler)) {
    return { path: localButler, source: '.tools/butler', checked };
  }

  // 3. System PATH
  const pathEnv = process.env.PATH || '';
  checked.push('system PATH');
  const candidateNames = isWindows ? ['butler.exe', 'butler'] : ['butler'];
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    for (const name of candidateNames) {
      const candidate = path.join(dir, name);
      if (isExecutableFile(candidate)) {
        return { path: candidate, source: 'PATH', checked };
      }
    }
  }

  return { path: null, source: null, checked };
}

function createChildEnv() {
  const nodeDir = path.dirname(process.execPath);
  const currentPath = process.env.PATH || '';
  const pathEntries = currentPath.split(path.delimiter).filter(Boolean);
  const hasNodeDir = pathEntries.some((entry) =>
    isWindows
      ? entry.toLowerCase() === nodeDir.toLowerCase()
      : entry === nodeDir,
  );

  return {
    ...process.env,
    PATH: hasNodeDir ? currentPath : `${nodeDir}${path.delimiter}${currentPath}`,
  };
}

function resolveNpmCliJs() {
  const npmExecPath = process.env.npm_execpath;
  if (
    npmExecPath &&
    /\.(c|m)?js$/i.test(npmExecPath) &&
    fs.existsSync(npmExecPath)
  ) {
    return npmExecPath;
  }

  const nodeDir = path.dirname(process.execPath);
  const candidates = [
    path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.resolve(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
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

function normalizeUserVersion(rawVersion) {
  const trimmed = (rawVersion || '').trim();
  return trimmed.replace(/^v(?=\d)/i, '');
}

function runBuildAndPackage(appName, workspaceName, explicitVersion = '') {
  const childEnv = createChildEnv();
  const npmCliJs = resolveNpmCliJs();

  console.log(`\nBuilding ${workspaceName} (apps/${appName})...`);
  if (npmCliJs) {
    execFileSync(
      process.execPath,
      [npmCliJs, '--workspace', workspaceName, 'run', 'build'],
      { cwd: repoRoot, stdio: 'inherit', env: childEnv },
    );
  } else if (!isWindows) {
    execFileSync('npm', ['--workspace', workspaceName, 'run', 'build'], {
      cwd: repoRoot,
      stdio: 'inherit',
      env: childEnv,
    });
  } else {
    throw new Error(
      'Unable to locate npm-cli.js alongside Node executable. Ensure npm is installed with Node.',
    );
  }

  console.log(`\nPackaging & verifying itch.io archive for "${appName}"...`);
  const packageArgs = [path.join(repoRoot, 'scripts', 'package-itch.mjs'), appName];
  if (explicitVersion) {
    packageArgs.push('--version', explicitVersion);
  }
  execFileSync(process.execPath, packageArgs, {
    cwd: repoRoot,
    stdio: 'inherit',
    env: childEnv,
  });
}

function formatCommandForDisplay(executable, args) {
  const quoteIfNeeded = (token) =>
    /[\s"'`$]/.test(token) ? `"${token.replace(/"/g, '\\"')}"` : token;
  return [quoteIfNeeded(executable), ...args.map(quoteIfNeeded)].join(' ');
}

function validateIdentifier(value, label) {
  if (/[\s/:\\]/.test(value)) {
    throw new Error(
      `Invalid ${label} "${value}": must not contain whitespace, "/", "\\", or ":".`,
    );
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const appName = args.app;
  if (!appName || /[\\/]/.test(appName) || appName === '.' || appName === '..') {
    throw new Error(`Invalid app name "${appName}".`);
  }

  const appDir = path.join(appsDir, appName);
  if (!fs.existsSync(appDir)) {
    throw new Error(`App directory does not exist: apps/${appName}`);
  }

  const configPath = path.join(appDir, 'itch.config.json');
  const pkgPath = path.join(appDir, 'package.json');

  const itchConfig = readJsonFile(configPath, `apps/${appName}/itch.config.json`);
  const appPkg = readJsonFile(pkgPath, `apps/${appName}/package.json`);

  const itchUser = (
    args.user ||
    process.env.ITCH_USER ||
    itchConfig.itchUser ||
    ''
  ).trim();
  const itchProject = (
    args.project ||
    process.env.ITCH_PROJECT ||
    itchConfig.itchProject ||
    ''
  ).trim();
  const channel = (
    args.channel ||
    process.env.ITCH_CHANNEL ||
    itchConfig.channel ||
    ''
  ).trim();
  const gitTag = getExactGitTag(appName);
  const rawVersion = (
    args.version ||
    process.env.RELEASE_VERSION ||
    gitTag ||
    appPkg.version ||
    ''
  ).trim();
  const versionTag = normalizeVersionTag(rawVersion);
  const version = normalizeUserVersion(rawVersion);

  if (itchUser) validateIdentifier(itchUser, 'itchUser');
  if (itchProject) validateIdentifier(itchProject, 'itchProject');
  if (channel) validateIdentifier(channel, 'channel');
  if (version && /\s/.test(version)) {
    throw new Error(`Invalid version "${version}": must not contain whitespace.`);
  }

  const butler = locateButler();
  const hasApiKey = Boolean((process.env.BUTLER_API_KEY || '').trim());

  const missingFields = [];
  if (!itchUser) missingFields.push('itchUser');
  if (!itchProject) missingFields.push('itchProject');
  if (!channel) missingFields.push('channel');
  if (!version) missingFields.push('version');

  if (!args.dryRun) {
    if (missingFields.length > 0) {
      throw new Error(
        [
          `Cannot publish to itch.io: missing required configuration (${missingFields.join(', ')}).`,
          `  - Edit apps/${appName}/itch.config.json (set "itchUser", "itchProject", and "channel"),`,
          `  - OR set environment variables: ITCH_USER, ITCH_PROJECT, ITCH_CHANNEL,`,
          `  - OR pass CLI flags: --user <username> --project <slug> --channel <name>.`,
          `  - For authentication, run "butler login" or set the BUTLER_API_KEY environment variable.`,
        ].join('\n'),
      );
    }

    if (!butler.path) {
      const extra = butler.envPathInvalid
        ? `\n  - BUTLER_PATH points to a missing file: ${butler.envPathInvalid}`
        : '';
      throw new Error(
        [
          `itch.io "butler" CLI was not found (checked: ${butler.checked.join(', ')}).${extra}`,
          `  - Download butler: https://itch.io/docs/butler/installing.html`,
          `  - Place it at .tools/butler/${isWindows ? 'butler.exe' : 'butler'}, add it to your system PATH, or set BUTLER_PATH.`,
          `  - Authenticate via "butler login" or by setting BUTLER_API_KEY.`,
        ].join('\n'),
      );
    }
  }

  if (!args.skipBuild) {
    const workspaceName = appPkg.name || path.posix.join('apps', appName);
    runBuildAndPackage(appName, workspaceName, args.version || '');
  }

  const versionedFilename = versionTag
    ? `${appName}-${versionTag}-itch.zip`
    : `${appName}-itch.zip`;
  const legacyFilename = `${appName}-itch.zip`;
  const versionedFullPath = path.join(releaseDir, versionedFilename);
  const legacyFullPath = path.join(releaseDir, legacyFilename);
  const useLegacyFallback =
    args.skipBuild && !fs.existsSync(versionedFullPath) && fs.existsSync(legacyFullPath);

  const zipFilename = useLegacyFallback ? legacyFilename : versionedFilename;
  const zipRelPath = path.posix.join('release', zipFilename);
  const zipFullPath = useLegacyFallback ? legacyFullPath : versionedFullPath;
  const zipExists = fs.existsSync(zipFullPath);
  const zipSizeKb = zipExists
    ? `${(fs.statSync(zipFullPath).size / 1024).toFixed(1)} KB`
    : null;

  const displayUser = itchUser || '<user>';
  const displayProject = itchProject || '<project>';
  const displayChannel = channel || '<channel>';
  const displayVersion = version || '<version>';
  const target = `${displayUser}/${displayProject}:${displayChannel}`;

  const pushArgs = ['push', zipRelPath, target, '--userversion', displayVersion];
  const displayButler = butler.path || 'butler';
  const displayCommand = formatCommandForDisplay(displayButler, pushArgs);

  console.log('');
  console.log(`=== itch.io Publish (${args.dryRun ? 'DRY RUN' : 'LIVE'}) ===`);
  console.log(`  App:          ${appName} (${appPkg.name || appName})`);
  console.log(`  Config:       apps/${appName}/itch.config.json`);
  console.log(`  Version:      ${displayVersion}`);
  console.log(`  Target:       ${target}  (format: <user>/<project>:<channel>)`);
  console.log(
    `  Archive:      ${zipRelPath}${zipExists ? ` (${zipSizeKb})` : ' [MISSING]'}`,
  );
  console.log(
    `  Butler:       ${butler.path ? `${butler.path} (via ${butler.source})` : 'not found'}`,
  );
  console.log(
    `  Auth:         ${
      hasApiKey
        ? 'BUTLER_API_KEY env var detected (value hidden)'
        : 'BUTLER_API_KEY not set (will rely on "butler login" credentials)'
    }`,
  );

  if (args.dryRun) {
    const warnings = [];

    if (!itchUser) {
      warnings.push(
        `itchUser is not configured yet. Set "itchUser" in apps/${appName}/itch.config.json, export ITCH_USER, or pass --user <username>.`,
      );
    }
    if (!itchProject) {
      warnings.push(
        `itchProject is not configured. Set "itchProject" in apps/${appName}/itch.config.json, export ITCH_PROJECT, or pass --project <slug>.`,
      );
    }
    if (!channel) {
      warnings.push(
        `channel is not configured. Set "channel" in apps/${appName}/itch.config.json, export ITCH_CHANNEL, or pass --channel <name>.`,
      );
    }
    if (!version) {
      warnings.push(
        `version is empty. Set "version" in apps/${appName}/package.json or pass --version <ver>.`,
      );
    }
    if (!zipExists) {
      warnings.push(
        `Archive ${zipRelPath} does not exist yet. Run without --skip-build (or run "npm run pack:itch") before publishing.`,
      );
    }
    if (!butler.path) {
      const extra = butler.envPathInvalid
        ? ` BUTLER_PATH="${butler.envPathInvalid}" does not exist.`
        : '';
      warnings.push(
        `butler CLI not found (checked: ${butler.checked.join(', ')}).${extra} Install butler from https://itch.io/docs/butler/installing.html and place it in .tools/butler/${isWindows ? 'butler.exe' : 'butler'}, add it to PATH, or set BUTLER_PATH.`,
      );
    }
    if (!hasApiKey) {
      warnings.push(
        'Auth guidance: Before live publishing, either run "butler login" once locally OR set BUTLER_API_KEY (from https://itch.io/user/settings/api-keys) for CI/non-interactive pushes.',
      );
    }

    if (warnings.length > 0) {
      console.log('');
      console.log('Warnings:');
      for (const warning of warnings) {
        console.log(`  [!] ${warning}`);
      }
    }

    console.log('');
    console.log('Dry-run command (NOT executed):');
    console.log(`  ${displayCommand}`);
    console.log('');
    console.log('Dry run complete. No files were uploaded to itch.io.');
    return;
  }

  // Live mode archive check and execution
  if (!zipExists) {
    throw new Error(
      `Archive not found: ${zipRelPath}. Omit --skip-build or run "npm run pack:itch" first.`,
    );
  }

  if (!hasApiKey) {
    console.log('');
    console.log(
      'Note: BUTLER_API_KEY is not set; butler will use credentials from "butler login".',
    );
  }

  console.log('');
  console.log(`Executing: ${displayCommand}`);
  execFileSync(butler.path, pushArgs, {
    cwd: repoRoot,
    stdio: 'inherit',
  });
  console.log(`\nSuccessfully pushed ${zipRelPath} to ${target} (v${version}).`);
}

try {
  main();
} catch (error) {
  console.error(`\nError: ${error.message}`);
  process.exit(1);
}
