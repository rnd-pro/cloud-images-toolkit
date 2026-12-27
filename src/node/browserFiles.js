import fs from 'fs';
import path from 'path';
import esbuild from 'esbuild';
import { getPath } from './getPath.js';

const STATIC_FOLDER = getPath('./src/ui/static');

const IMS_TYPES = [
  'audio',
  'diff',
  'gallery',
  'map',
  'model',
  'pano',
  'spinner',
  'video',
];

const CONTENT_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** @type {Promise<Map<string, Uint8Array>> | null} */
let builtFiles = null;

/** @type {import('esbuild').Plugin} */
let serverConfig = {
  name: 'server-config',
  setup(build) {
    build.onResolve({
      filter: /\/node\/CFG\.js$/,
    }, () => ({
      path: '/CFG.js',
      external: true,
    }));
  },
};

/** @returns {Promise<Map<string, Uint8Array>>} */
async function buildFiles() {
  let outdir = getPath('./assets');
  let { outputFiles } = await esbuild.build({
    entryPoints: {
      app: getPath('./src/ui/components/cit-app-shell/cit-ui.js'),
      story: getPath('./src/ui/storyPage.js'),
      ...Object.fromEntries(IMS_TYPES.map((type) => {
        return [`ims/${type}`, `immersive-media-spots/wgt/${type}/index.js`];
      })),
    },
    absWorkingDir: getPath('./'),
    outdir,
    bundle: true,
    // Shared chunks keep one copy of Symbiote.js for the dashboard and all widgets
    splitting: true,
    format: 'esm',
    write: false,
    plugins: [serverConfig],
  });
  return new Map(outputFiles.map((file) => {
    return [path.relative(outdir, file.path).split(path.sep).join('/'), file.contents];
  }));
}

/** Runs on each page load, so changes in the UI code are visible after a reload */
export async function updateBrowserFiles() {
  builtFiles = buildFiles();
  await builtFiles;
}

/**
 * @param {string} pathname
 * @returns {Promise<{ content: Uint8Array, contentType: string } | null>}
 */
export async function getBrowserFile(pathname) {
  let [, folder, ...rest] = pathname.split('/');
  let name = rest.join('/');
  /** @type {Uint8Array | undefined} */
  let content;
  if (folder === 'assets') {
    builtFiles ??= buildFiles();
    content = (await builtFiles).get(name);
  } else if (folder === 'static' && fs.readdirSync(STATIC_FOLDER).includes(name)) {
    content = fs.readFileSync(path.join(STATIC_FOLDER, name));
  }
  let contentType = CONTENT_TYPES[path.extname(name)];
  return content && contentType ? {
    content,
    contentType,
  } : null;
}
