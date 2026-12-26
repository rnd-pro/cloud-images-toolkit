import fs from 'fs';
import path from 'path';

const TMP_DIR = path.resolve('./TMP/test-e2e');
let httpPort = Number(process.argv[2]);

/**
 * @param {string} name
 * @param {Partial<CITConfig>} options
 */
function createCollection(name, options) {
  return {
    name,
    syncDataPath: `./${name}.json`,
    imsDataFolder: `./ims-${name}/`,
    imgSrcFolder: `./store-${name}/`,
    apiKeyPath: './API_KEY',
    projectId: 'test-project',
    imgUrlTemplate: `https://${name}.example.com/{UID}/{VARIANT}`,
    uploadUrlTemplate: 'https://api.example.com/{PROJECT}/upload',
    fetchUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}/blob',
    removeUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}',
    imgTypes: ['png', 'jpg', 'webp'],
    ...options,
  };
}

/** @param {string[]} files */
function createSyncData(files) {
  return Object.fromEntries(files.map((file) => {
    return [`./store-filled/${file}`, {
      cdnId: `cdn-${file.replaceAll('/', '-')}`,
      uploadDate: '2026-01-01',
      imageName: file.split('/').pop(),
      alt: '',
      tags: [],
      width: '100',
      height: '100',
      aspectRatio: '1/1',
      srcFormat: 'PNG',
    }];
  }));
}

fs.rmSync(TMP_DIR, {
  recursive: true,
  force: true,
});
fs.mkdirSync(TMP_DIR, {
  recursive: true,
});
process.chdir(TMP_DIR);

fs.writeFileSync('cit-config.json', JSON.stringify([
  createCollection('empty', {
    variants: ['320', '640', '1024', 'max'],
    httpPort,
  }),
  createCollection('filled', {
    imgSrcFolder: './store-filled',
    variants: ['200', '400', 'max'],
  }),
]));
fs.writeFileSync('API_KEY', 'test-api-key');
fs.writeFileSync('filled.json', JSON.stringify(createSyncData([
  'root.png',
  'shoe/1.png',
  'shoe/2.png',
  '1/a.png',
  '11/b.png',
])));

await import('../../src/node/serve.js');
