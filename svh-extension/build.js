const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const watch = process.argv.includes('--watch');
const targetArg = process.argv.find((arg) => arg.startsWith('--target='));
const requestedTarget = targetArg ? targetArg.split('=')[1].toLowerCase() : null;

const VALID_TARGETS = ['chrome', 'firefox'];
let targetsToBuild = [];

if (requestedTarget) {
  if (requestedTarget === 'all') {
    targetsToBuild = VALID_TARGETS;
  } else if (VALID_TARGETS.includes(requestedTarget)) {
    targetsToBuild = [requestedTarget];
  } else {
    console.error(`Invalid target "${requestedTarget}". Valid targets are: ${VALID_TARGETS.join(', ')}, all`);
    process.exit(1);
  }
} else {
  targetsToBuild = VALID_TARGETS;
}

const entries = [
  { entry: 'src/background.ts', outRelative: 'background.js' },
  { entry: 'src/content/injector.ts', outRelative: 'content/injector.js' },
  { entry: 'src/options/options.ts', outRelative: 'options.js' },
  { entry: 'src/popup/popup.ts', outRelative: 'popup.js' },
  { entry: 'src/content/sidebar/sidebar.tsx', outRelative: 'sidebar.js' },
];

function readEnv() {
  let isDev = false;
  if (fs.existsSync('.env')) {
    const envContent = fs.readFileSync('.env', 'utf-8');
    for (const line of envContent.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const parts = trimmed.split('=');
      if (parts[0].trim() === 'IS_DEV') {
        isDev = parts.slice(1).join('=').trim() === 'true';
      }
    }
  }
  return isDev;
}

function copyDirectory(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyHtmlWithVersion(srcPath, destPath, version) {
  let content = fs.readFileSync(srcPath, 'utf-8');
  if (version) {
    content = content.replace(/id="version">v[^<]*/g, `id="version">v${version}`);
  }
  fs.writeFileSync(destPath, content);
}

function generateManifestForTarget(baseManifest, target) {
  const manifest = JSON.parse(JSON.stringify(baseManifest));

  if (target === 'firefox') {
    manifest.background = {
      scripts: ['background.js'],
    };
    manifest.browser_specific_settings = {
      gecko: {
        id: 'svh-extension@scriptcase-hub.local',
        strict_min_version: '109.0',
      },
    };
    manifest.host_permissions = [];
    manifest.optional_permissions = [
      'https://*/*',
      'http://*/*',
    ];
    manifest.optional_host_permissions = [
      'https://*/*',
      'http://*/*',
    ];
  } else {
    // Chrome
    manifest.background = {
      service_worker: 'background.js',
      type: 'module',
    };
    delete manifest.browser_specific_settings;
  }

  return manifest;
}

async function buildTarget(target, isDev) {
  const outDir = path.join('dist', target);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const baseManifest = JSON.parse(fs.readFileSync('manifest.json', 'utf-8'));
  const version = baseManifest.version || '';

  console.log(`\n📦 Building for [${target.toUpperCase()}] (v${version}) into ${outDir}/...`);

  // Build JS/TS bundles
  for (const { entry, outRelative } of entries) {
    const isBackground = entry.includes('background.ts');
    const outFile = path.join(outDir, outRelative);
    const outSubDir = path.dirname(outFile);
    if (!fs.existsSync(outSubDir)) {
      fs.mkdirSync(outSubDir, { recursive: true });
    }

    const format = target === 'chrome' && isBackground ? 'esm' : 'iife';
    const esbuildTarget = target === 'firefox' ? 'firefox109' : 'chrome100';

    const ctx = await esbuild.context({
      entryPoints: [entry],
      bundle: true,
      outfile: outFile,
      platform: 'browser',
      target: esbuildTarget,
      format,
      tsconfig: 'tsconfig.json',
      define: {
        __IS_DEV__: String(isDev),
      },
    });

    if (watch) {
      await ctx.watch();
      console.log(`  [${target}] Watching ${entry} -> ${outFile}`);
    } else {
      await ctx.rebuild();
      console.log(`  [${target}] Built ${entry} -> ${outFile}`);
      await ctx.dispose();
    }
  }

  // Generate target-specific manifest.json
  const targetManifest = generateManifestForTarget(baseManifest, target);
  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(targetManifest, null, 2) + '\n',
    'utf-8'
  );
  console.log(`  [${target}] Generated manifest.json`);

  // Copy HTML assets
  copyHtmlWithVersion('src/options/options.html', path.join(outDir, 'options.html'), version);
  copyHtmlWithVersion('src/popup/popup.html', path.join(outDir, 'popup.html'), version);

  // Copy static folders
  copyDirectory('images', path.join(outDir, 'images'));
  copyDirectory('inject', path.join(outDir, 'inject'));
  copyDirectory('src/vendor', path.join(outDir, 'vendor'));

  console.log(`✅ [${target.toUpperCase()}] build complete.`);
}

async function main() {
  const isDev = readEnv();
  console.log(`Starting SVH Extension build (dev=${isDev}, watch=${watch}, targets=${targetsToBuild.join(', ')})...`);

  for (const target of targetsToBuild) {
    await buildTarget(target, isDev);
  }
}

main().catch((e) => {
  console.error('Build failed:', e);
  process.exit(1);
});
