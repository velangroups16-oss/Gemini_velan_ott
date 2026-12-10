const fs = require('fs');
const path = require('path');

const REQUIRED_ASSETS = [
  'index.html', 'page.html', 'admin.html', 'api-client.js',
  'capacitor-bridge.js', 'studio-materials.js', 'file-manager.js',
  'studio-3d.js', 'studio-fx.css', 'studio-packs.js', 'video-player.js',
];

function copyDirectoryContents(sourceDir, destinationDir) {
  fs.mkdirSync(destinationDir, { recursive: true });
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const source = path.join(sourceDir, entry.name);
    const destination = path.join(destinationDir, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Build refuses symbolic link in public assets: ${source}`);
    if (entry.isDirectory()) copyDirectoryContents(source, destination);
    else if (entry.isFile()) fs.copyFileSync(source, destination);
  }
}

function runBuild(projectRoot = path.resolve(__dirname, '../..')) {
  const rootDir = path.resolve(projectRoot);
  const publicDir = path.join(rootDir, 'public');
  if (!fs.existsSync(publicDir) || !fs.statSync(publicDir).isDirectory()) throw new Error('Missing public directory');
  for (const asset of REQUIRED_ASSETS) {
    const assetPath = path.join(publicDir, asset);
    if (!fs.existsSync(assetPath) || !fs.statSync(assetPath).isFile()) throw new Error(`Missing required public asset: ${asset}`);
  }
  const distDir = path.join(rootDir, 'dist');
  const androidPublicDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'public');
  copyDirectoryContents(publicDir, distDir);
  copyDirectoryContents(publicDir, androidPublicDir);
  const missing = REQUIRED_ASSETS.filter((asset) => !fs.existsSync(path.join(distDir, asset)) || !fs.existsSync(path.join(androidPublicDir, asset)));
  if (missing.length) throw new Error(`Build output verification failed: ${missing.join(', ')}`);
  return { ok: true, projectRoot: rootDir, distDir, androidPublicDir, copiedAssets: REQUIRED_ASSETS.length };
}

module.exports = { runBuild, REQUIRED_ASSETS };
if (require.main === module) {
  try {
    const result = runBuild();
    process.stdout.write(`Build successful: copied ${result.copiedAssets} required assets to dist/ and Android assets.\n`);
  } catch (error) {
    process.stderr.write(`Build failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}