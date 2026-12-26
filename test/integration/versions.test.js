import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT, createImage, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.join(PROJECT_ROOT, 'TMP/test-versions');
const IMG_PATH = './store/a.png';

/** @param {string} port */
async function openPage(port) {
  let ws = new WebSocket(`ws://127.0.0.1:${port}`);
  await new Promise((resolve) => ws.addEventListener('open', resolve));
  let lastId = 0;
  return {
    /**
     * @param {WsCmdType} cmd
     * @param {object} [params]
     * @returns {Promise<any>}
     */
    send: (cmd, params) => new Promise((resolve, reject) => {
      let id = ++lastId;
      ws.addEventListener('message', ({ data: message }) => {
        let { cmd: answer, data } = JSON.parse(message);
        if (answer !== 'RESULT' || data.id !== id) {
          return;
        }
        if (data.error) {
          reject(new Error(data.error));
        } else {
          resolve(data.data);
        }
      });
      ws.send(JSON.stringify({
        cmd,
        id,
        data: {
          collectionIndex: 0,
          ...params,
        },
      }));
    }),
    close: () => ws.close(),
  };
}

/**
 * Uploads the image and changes it, so it has old versions
 * @param {import('./TestProject.js').TestProject} project
 * @param {string[]} contents
 */
async function uploadVersions(project, contents) {
  for (let [index, content] of contents.entries()) {
    project.writeImage('a.png', content);
    await waitUntil(() => project.readSyncData()[IMG_PATH]?.cdnId === `id-${index + 1}`);
  }
}

/** @param {import('./TestProject.js').TestProject} project */
let getOldIds = (project) => (project.readSyncData()[IMG_PATH].oldVersions || []).map(({ cdnId }) => cdnId);

/** @param {import('./TestProject.js').TestProject} project */
let readImage = (project) => fs.readFileSync(project.getImagePath('a.png'));

/**
 * @param {string} port
 * @param {Record<string, string>} params
 */
let getImageUrl = (port, params) => `http://127.0.0.1:${port}/local-images/0?${new URLSearchParams({
  path: IMG_PATH,
  ...params,
})}`;

/**
 * Saves an edited image like the image editor of the dashboard
 * @param {string} port
 * @param {string} text
 * @param {ImageEdits} edits
 * @param {Record<string, string>} [params]
 */
let saveEdited = (port, text, edits, params) => fetch(getImageUrl(port, {
  edits: JSON.stringify(edits),
  ...params,
}), {
  method: 'PUT',
  body: /** @type {BodyInit} */ (createImage(text)),
});

describe('versions', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'goes back to an old version together with the local file', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await uploadVersions(project, ['first', 'second']);
      await page.send('EDIT', {
        update: {
          [IMG_PATH]: {
            alt: 'text',
          },
        },
      });

      await page.send('RESTORE_VERSION', {
        imgPath: IMG_PATH,
        cdnId: 'id-1',
      });
      let image = project.readSyncData()[IMG_PATH];
      assert.equal(image.cdnId, 'id-1');
      assert.equal(image.alt, 'text');
      assert.deepEqual(getOldIds(project), ['id-2']);
      assert.deepEqual(readImage(project), createImage('first'));

      // The changed file is not taken for a new image
      let { failed } = await page.send('SYNC');
      assert.equal(failed, 0);
      assert.equal(project.uploadsCount, 2);

      // An image without a local file does not get one
      fs.rmSync(project.getImagePath('a.png'));
      await page.send('RESTORE_VERSION', {
        imgPath: IMG_PATH,
        cdnId: 'id-2',
      });
      assert.equal(project.readSyncData()[IMG_PATH].cdnId, 'id-2');
      assert.equal(fs.existsSync(project.getImagePath('a.png')), false);
      page.close();
    });
  });

  testProject(TMP_DIR, 'does not lose local changes and does not switch to a missing version', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await uploadVersions(project, ['first', 'second']);
      let version = {
        imgPath: IMG_PATH,
        cdnId: 'id-1',
      };

      project.isUploadRefused = true;
      project.writeImage('a.png', 'third');
      assert.deepEqual(await page.send('RESTORE_VERSION', version), {
        hasLocalChanges: true,
      });
      assert.deepEqual(readImage(project), createImage('third'));

      project.stored.delete('id-1');
      await assert.rejects(page.send('RESTORE_VERSION', {
        ...version,
        isReplacing: true,
      }), /can not be downloaded/);
      assert.equal(project.readSyncData()[IMG_PATH].cdnId, 'id-2');
      assert.deepEqual(readImage(project), createImage('third'));

      project.stored.set('id-1', createImage('first'));
      await page.send('RESTORE_VERSION', {
        ...version,
        isReplacing: true,
      });
      assert.equal(project.readSyncData()[IMG_PATH].cdnId, 'id-1');
      assert.deepEqual(readImage(project), createImage('first'));
      page.close();
    });
  });

  testProject(TMP_DIR, 'saves an edited image as a new version that can be edited again', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await uploadVersions(project, ['original']);
      let edits = {
        source: 'id-1',
        turns: 1,
      };

      let answer = await saveEdited(port, 'edited', edits);
      assert.deepEqual(await answer.json(), {
        hasLocalChanges: false,
      });
      let image = project.readSyncData()[IMG_PATH];
      assert.equal(image.cdnId, 'id-2');
      assert.deepEqual(image.edits, edits);
      assert.deepEqual(getOldIds(project), ['id-1']);
      assert.deepEqual(readImage(project), createImage('edited'));

      // The editor starts from the original again
      let original = await fetch(getImageUrl(port, {
        version: 'id-1',
      }));
      assert.deepEqual(Buffer.from(await original.arrayBuffer()), createImage('original'));

      // Edits belong to the version that they made
      await page.send('RESTORE_VERSION', {
        imgPath: IMG_PATH,
        cdnId: 'id-1',
      });
      image = project.readSyncData()[IMG_PATH];
      assert.equal(Object.hasOwn(image, 'edits'), false);
      assert.deepEqual(image.oldVersions[0].edits, edits);

      // Without the original there is nothing to start from
      await page.send('RESTORE_VERSION', {
        imgPath: IMG_PATH,
        cdnId: 'id-2',
      });
      assert.deepEqual(project.readSyncData()[IMG_PATH].edits, edits);
      await page.send('DELETE_VERSIONS', {
        imgPath: IMG_PATH,
        cdnIds: ['id-1'],
      });
      assert.equal(Object.hasOwn(project.readSyncData()[IMG_PATH], 'edits'), false);

      // The saved file is not taken for a changed image
      assert.equal((await page.send('SYNC')).failed, 0);
      assert.equal(project.uploadsCount, 2);
      page.close();
    });
  });

  testProject(TMP_DIR, 'does not lose local changes when an edited image is saved', async (project) => {
    await project.withDashboard(async (port) => {
      await uploadVersions(project, ['original']);
      let edits = {
        source: 'id-1',
        isMirrored: true,
      };
      project.isUploadRefused = true;
      project.writeImage('a.png', 'local');
      assert.deepEqual(await (await saveEdited(port, 'edited', edits)).json(), {
        hasLocalChanges: true,
      });
      assert.equal((await saveEdited(port, 'edited', edits, {
        replace: '1',
      })).status, 400);
      assert.equal(project.readSyncData()[IMG_PATH].cdnId, 'id-1');
      assert.deepEqual(readImage(project), createImage('local'));

      project.isUploadRefused = false;
      await saveEdited(port, 'edited', edits, {
        replace: '1',
      });
      assert.deepEqual(project.readSyncData()[IMG_PATH].edits, edits);
      assert.deepEqual(readImage(project), createImage('edited'));

      assert.equal((await saveEdited(port, 'other', {
        source: 'unknown',
      })).status, 400);
    });
  });

  testProject(TMP_DIR, 'deletes only the chosen versions and keeps copies of other images', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await uploadVersions(project, ['first', 'second', 'third']);
      // Uses the first copy
      project.writeImage('b.png', 'first');
      await waitUntil(() => project.readSyncData()['./store/b.png']?.cdnId === 'id-1');

      await page.send('DELETE_VERSIONS', {
        imgPath: IMG_PATH,
        cdnIds: ['id-1', 'id-3'],
      });
      assert.deepEqual(getOldIds(project), ['id-2']);
      assert.equal(project.readSyncData()[IMG_PATH].cdnId, 'id-3');
      assert.deepEqual([...project.stored.keys()], ['id-1', 'id-2', 'id-3']);

      await page.send('DELETE_VERSIONS', {
        imgPath: IMG_PATH,
        cdnIds: ['id-2'],
      });
      assert.equal(Object.hasOwn(project.readSyncData()[IMG_PATH], 'oldVersions'), false);
      assert.deepEqual([...project.stored.keys()], ['id-1', 'id-3']);
      page.close();
    });
  });

  testProject(TMP_DIR, 'uploads missing images again and keeps their description', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await uploadVersions(project, ['first']);
      project.writeImage('b.png', 'b');
      project.writeImage('c.png', 'c');
      await waitUntil(() => Object.keys(project.readSyncData()).length === 3);
      await page.send('EDIT', {
        update: {
          [IMG_PATH]: {
            alt: 'text',
          },
        },
      });
      project.stored.clear();
      fs.rmSync(project.getImagePath('c.png'));

      let report = await page.send('CHECK');
      assert.deepEqual(report.missingOnCdn, [IMG_PATH, './store/b.png', './store/c.png']);
      assert.deepEqual(report.canUploadAgain, [IMG_PATH, './store/b.png']);

      assert.equal((await page.send('UPLOAD_AGAIN', {
        selection: [IMG_PATH, './store/b.png', './store/c.png'],
      })).done, 2);
      let image = project.readSyncData()[IMG_PATH];
      assert.equal(image.alt, 'text');
      assert.deepEqual(getOldIds(project), []);
      assert.deepEqual(project.stored.get(image.cdnId), createImage('first'));
      assert.deepEqual((await page.send('CHECK')).missingOnCdn, ['./store/c.png']);
      page.close();
    });
  });
});
