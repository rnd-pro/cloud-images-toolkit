import fs from 'fs';
import path from 'path';
import { parseArgs } from 'util';
import { AI_SERVICE_TYPES } from '../../iso/aiServices.js';
import { CONFIG_FILE, readProfiles } from '../config.js';
import { BUILT_IN_CDNS, resolveConnector } from '../connectors/index.js';
import { withAiDefaults } from '../createAiConfig.js';
import { writeFileSafely } from '../files.js';
import { withVideoDefaults } from '../createVideoCollection.js';
import { getPath } from '../getPath.js';
import { ask } from './ask.js';

const DEFAULT_CDN = 'cloudflare';
const CLOUDFLARE_FIELDS = {
  projectId: '<ACCOUNT_ID>',
  imgUrlTemplate: 'https://imagedelivery.net/<ACCOUNT_HASH>/{UID}/{VARIANT}',
};

/** @param {string} cdn */
function createConfig(cdn) {
  let {
    syncDataPath,
    imsDataFolder,
    imsDataMinify,
    imgSrcFolder,
    apiKeyPath,
    variants,
    imgTypes,
  } = JSON.parse(fs.readFileSync(getPath('./cit-config_REFERENCE.json'), 'utf8'));
  let config = {
    name: path.basename(process.cwd()),
    cdn,
    ...(cdn === 'cloudflare' && CLOUDFLARE_FIELDS),
    syncDataPath,
    imsDataFolder,
    imsDataMinify,
    imgSrcFolder,
    apiKeyPath,
    variants,
    imgTypes,
  };
  writeFileSafely(CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`);
}

/**
 * @param {string} line
 * @returns {string}
 */
function normalizeIgnoreLine(line) {
  return line.trim().replace(/^\.?\//, '').replace(/\/$/, '');
}

/**
 * @param {string[]} filePaths
 * @returns {string[]} added lines
 */
function addToGitignore(filePaths) {
  let content = fs.existsSync('.gitignore') ? fs.readFileSync('.gitignore', 'utf8') : '';
  let ignored = new Set(content.split('\n').map(normalizeIgnoreLine));
  let lines = [...new Set(filePaths)].map((filePath) => {
    let relative = path.relative('.', filePath).replaceAll(path.sep, '/');
    return filePath.endsWith('/') ? `${relative}/` : relative;
  }).filter((line) => {
    return !line.startsWith('..') && !path.isAbsolute(line) && !ignored.has(normalizeIgnoreLine(line));
  });
  if (lines.length) {
    let separator = !content || content.endsWith('\n') ? '' : '\n';
    writeFileSafely('.gitignore', `${content}${separator}${lines.join('\n')}\n`);
  }
  return lines;
}

/**
 * Creates only what is missing, existing files keep their content
 * @param {string[]} args
 * @returns {Promise<number>}
 */
export async function init(args) {
  let { positionals: [cdnArgument] } = parseArgs({
    args,
    allowPositionals: true,
  });
  let isNew = !fs.existsSync(CONFIG_FILE);
  if (isNew) {
    let cdn = cdnArgument || await ask(`CDN (${BUILT_IN_CDNS.join(', ')} or a path to your connector) [${DEFAULT_CDN}]: `, DEFAULT_CDN);
    await resolveConnector({
      cdn,
    });
    createConfig(cdn);
    console.log(`✅ Created ${CONFIG_FILE}`);
  } else {
    console.log(`🟡 ${CONFIG_FILE} already exists, it is not changed`);
  }

  let profiles = readProfiles();
  let videos = profiles.filter(({ video }) => video).map(({ video }) => withVideoDefaults(video));
  let aiConfigs = profiles.filter(({ ai }) => ai).map(({ ai }) => withAiDefaults(ai));
  let folders = [
    ...profiles.map(({ imgSrcFolder }) => imgSrcFolder),
    ...videos.map(({ srcFolder }) => srcFolder),
  ].filter((folder) => folder && !fs.existsSync(folder));
  new Set(folders).forEach((folder) => {
    fs.mkdirSync(folder, {
      recursive: true,
    });
    console.log(`✅ Created ${folder}`);
  });

  let ignoredLines = addToGitignore([
    ...profiles.map(({ imgSrcFolder, apiKeyPath }) => ({
      srcFolder: imgSrcFolder,
      apiKeyPath,
    })),
    ...videos,
    ...aiConfigs.flatMap((ai) => AI_SERVICE_TYPES.map((service) => ({
      srcFolder: ai.folder,
      apiKeyPath: ai[service].apiKeyPath,
    }))),
  ].flatMap(({ srcFolder, apiKeyPath }) => [
    srcFolder && `${srcFolder.replace(/\/+$/, '')}/`,
    apiKeyPath,
  ]).filter(Boolean));
  if (ignoredLines.length) {
    console.log(`✅ Added to .gitignore: ${ignoredLines.join(', ')}`);
  }

  if (isNew) {
    let [{ cdn, apiKeyPath }] = profiles;
    console.log([
      '',
      'Next steps:',
      `- Save the API key of your CDN to ${apiKeyPath}. Its format is described here: https://github.com/rnd-pro/cloud-images-toolkit/blob/main/docs/connectors.md`,
      ...(cdn === 'cloudflare' ? [`- Replace <ACCOUNT_ID> and <ACCOUNT_HASH> in ${CONFIG_FILE} with the values from the Cloudflare Images dashboard`] : []),
      '- Run "cit" to open the dashboard',
    ].join('\n'));
  }
  return 0;
}

export default init;
