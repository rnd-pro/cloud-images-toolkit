import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createImage, PROJECT_ROOT, testProject, waitUntil } from './TestProject.js';
import { API_KEY, withAgent } from './withAgent.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-mcp');

describe('MCP server', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'writes only protocol messages to the output and exits with the agent', async (project) => {
    // This old option causes a message in the log
    project.changeConfig((config) => ({
      ...config,
      wsPort: 8080,
    }));
    let cit = spawn(process.execPath, [path.join(PROJECT_ROOT, 'bin/cit.js'), 'mcp'], {
      cwd: project.folder,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let output = '';
    let log = '';
    cit.stdout.on('data', (data) => {
      output += data;
    });
    cit.stderr.on('data', (data) => {
      log += data;
    });
    cit.stdin.write(`${JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: {
          name: 'test',
          version: '1.0.0',
        },
      },
    })}\n`);
    try {
      await waitUntil(() => output.endsWith('\n'));
      cit.stdin.end();
      await waitUntil(() => cit.exitCode !== null);
    } finally {
      cit.kill();
    }
    assert.equal(cit.exitCode, 0);
    assert.match(log, /wsPort/);
    let messages = output.trim().split('\n').map((line) => JSON.parse(line));
    assert.deepEqual(messages.map(({ id }) => id), [1]);
  });

  testProject(TMP_DIR, 'finds and shows images without changing anything', async (project) => {
    project.stored.set('cat', createImage('cat'));
    project.writeSyncData({
      'animals/cat.png': {
        cdnId: 'cat',
        alt: 'A "red" cat',
        tags: ['Animals'],
      },
      'animals/dogs/10.png': {
        cdnId: 'gone',
      },
      'animals/dogs/9.png': {
        cdnId: 'dog-9',
      },
      'house.png': {
        cdnId: 'house',
      },
    });
    let syncData = fs.readFileSync(project.syncDataPath, 'utf8');

    await withAgent(project, async (call, client) => {
      let { tools } = await client.listTools();
      assert.ok(tools.length > 0);
      assert.ok(!tools.some(({ name }) => name.includes('delete')), 'deletion is off by default');

      let { data: { collections: [collection] } } = await call('cit_collections');
      assert.equal(collection.images, 4);
      assert.equal(collection.canDelete, false);

      let { data: overview } = await call('cit_overview', {
        folder: './store/animals',
      });
      assert.equal(overview.images, 3);
      assert.equal(overview.withoutDescription, 2);
      assert.deepEqual(overview.subfolders.map(({ folder }) => folder), ['./store/animals/dogs/']);
      assert.deepEqual(overview.tags, {
        Animals: 1,
      });

      /** @param {object} input */
      let find = async (input) => (await call('cit_find_images', input)).data.images.map((image) => image.path);
      assert.deepEqual(await find({
        query: 'CAT red',
      }), ['./store/animals/cat.png']);
      assert.deepEqual(await find({
        folder: './store/animals/dogs/',
      }), ['./store/animals/dogs/9.png', './store/animals/dogs/10.png']);
      assert.deepEqual(await find({
        tag: 'animals',
      }), ['./store/animals/cat.png']);
      let { data: page } = await call('cit_find_images', {
        withoutDescription: true,
        limit: 2,
      });
      assert.equal(page.total, 3);
      assert.equal(page.nextOffset, 2);

      // An image that is missing on the CDN does not hide the others
      let { content } = await call('cit_view_images', {
        paths: ['./store/animals/dogs/10.png', './store/animals/cat.png'],
      });
      assert.deepEqual(content.map(({ type }) => type), ['text', 'text', 'image']);
      assert.match(JSON.parse(content[0].text).error, /404/);
      assert.equal(content[2].mimeType, 'image/png');
      assert.deepEqual(Buffer.from(content[2].data, 'base64'), createImage('cat'));

      let { data: embed } = await call('cit_embed_code', {
        paths: ['./store/animals/cat.png'],
      });
      assert.match(embed.images[0].code, /\/cat\?width=320[^]*alt="A &quot;red&quot; cat"/);

      let { data: report } = await call('cit_check', {
        checkCdn: true,
      });
      assert.equal(report.missingOnCdn.count, 3);
    });
    assert.equal(fs.readFileSync(project.syncDataPath, 'utf8'), syncData);
  });

  testProject(TMP_DIR, 'describes images, all of them or none', async (project) => {
    project.writeSyncData({
      'a.png': {
        cdnId: 'a',
        alt: 'old',
        tags: ['old'],
      },
    });
    await withAgent(project, async (call) => {
      let wrong = await call('cit_edit_images', {
        images: [
          {
            path: './store/a.png',
            alt: 'new',
          },
          {
            path: './store/unknown.png',
            alt: 'new',
          },
        ],
      });
      assert.ok(wrong.isError);
      assert.match(wrong.data.error, /unknown\.png/);
      assert.equal(project.readSyncData()['./store/a.png'].alt, 'old');

      assert.ok(!(await call('cit_edit_images', {
        images: [
          {
            path: './store/a.png',
            alt: ' new ',
          },
        ],
      })).isError);
      let image = project.readSyncData()['./store/a.png'];
      assert.equal(image.alt, 'new');
      assert.deepEqual(image.tags, ['old']);

      // Other fields are not available
      assert.ok((await call('cit_edit_images', {
        images: [
          {
            path: './store/a.png',
            cdnId: 'other',
          },
        ],
      })).isError);
      assert.equal(project.readSyncData()['./store/a.png'].cdnId, 'a');
    });
  });

  testProject(TMP_DIR, 'uploads each file once and names the reason of a failure', async (project) => {
    project.writeImage('a.png', 'a');
    project.writeImage('b.png', 'b');
    await withAgent(project, async (call) => {
      await Promise.all([call('cit_sync'), call('cit_sync')]);
      assert.equal(project.uploadsCount, 2);

      fs.writeFileSync(project.getImagePath('broken.png'), 'text');
      let [result] = (await call('cit_sync')).data.collections;
      assert.equal(result.failed, 1);
      assert.match(result.errors[0], /^\.\/store\/broken\.png: .+/);

      fs.rmSync(project.getImagePath('a.png'));
      assert.equal((await call('cit_download', {
        paths: ['./store/a.png'],
      })).data.done, 1);
      assert.deepEqual(fs.readFileSync(project.getImagePath('a.png')), createImage('a'));
    });
  });

  testProject(TMP_DIR, 'works through the open dashboard', async (project) => {
    await withAgent(project, async (call) => {
      await project.withDashboard(async (port) => {
        assert.equal((await call('cit_collections')).data.dashboard, `127.0.0.1:${port}`);

        project.writeImage('a.png', 'a');
        let { data } = await call('cit_sync');
        assert.equal(data.collections[0].done, 1);

        let page = new WebSocket(`ws://127.0.0.1:${port}`);
        await new Promise((resolve) => page.addEventListener('open', resolve));
        /** @type {string[]} */
        let notifications = [];
        page.addEventListener('message', ({ data: message }) => notifications.push(JSON.parse(message).cmd));
        await call('cit_edit_images', {
          images: [
            {
              path: './store/a.png',
              alt: 'new',
            },
          ],
        });
        await waitUntil(() => notifications.includes('UPDATE'));
        page.close();
        let images = await (await fetch(`http://127.0.0.1:${port}/sync-data/0.json`)).json();
        assert.equal(images['./store/a.png'].alt, 'new');

        // An error of the dashboard is an error for the agent too
        fs.writeFileSync(project.syncDataPath, '{');
        assert.match((await call('cit_sync')).data.collections[0].error, /damaged/);
        fs.writeFileSync(project.syncDataPath, JSON.stringify(images));

        // Longer than the delay of the folder check in the dashboard
        await new Promise((resolve) => setTimeout(resolve, 1500));
        assert.equal(project.uploadsCount, 1);
      });
      assert.equal((await call('cit_collections')).data.dashboard, null);
    });
  });

  testProject(TMP_DIR, 'deletes only where the user allowed it', async (project) => {
    project.changeConfig((config) => [
      config,
      {
        ...config,
        name: 'open',
        imgSrcFolder: './open/',
        syncDataPath: './open.json',
        allowAgentDelete: true,
      },
    ]);
    project.writeImage('a.png', 'a');
    fs.mkdirSync(path.join(project.folder, 'open'));
    fs.writeFileSync(path.join(project.folder, 'open/b.png'), createImage('b'));
    await withAgent(project, async (call) => {
      await call('cit_sync');
      assert.equal(project.stored.size, 2);

      let paths = ['./store/a.png'];
      let withoutCollection = await call('cit_delete_images', {
        paths,
      });
      assert.ok(withoutCollection.isError);
      let forbidden = await call('cit_delete_images', {
        collection: 0,
        paths,
      });
      assert.match(forbidden.data.error, /turned off/);
      assert.equal(project.stored.size, 2);
      assert.match((await call('cit_delete_story', {
        collection: 0,
        id: 'tour',
      })).data.error, /turned off/);

      assert.equal((await call('cit_delete_images', {
        collection: 1,
        paths: ['./open/b.png'],
      })).data.done, 1);
      assert.equal(project.stored.size, 1);
      assert.equal(fs.existsSync(path.join(project.folder, 'open/b.png')), false);

      // The user turned it off in the meantime
      project.changeConfig(([config]) => config);
      assert.match((await call('cit_collections')).data.error, /was changed/);
    });
  });

  testProject(TMP_DIR, 'does not write outside of the image folder', async (project) => {
    project.stored.set('a', createImage('a'));
    project.writeSyncData({
      '../../outside.png': {
        cdnId: 'a',
      },
    });
    await withAgent(project, async (call) => {
      let { data } = await call('cit_download', {
        paths: ['./store/../../outside.png'],
      });
      assert.match(data.error, /outside of the image folder/);
      assert.equal(fs.existsSync(path.join(project.folder, '../outside.png')), false);
    });
  });

  testProject(TMP_DIR, 'creates widgets and refuses wrong settings', async (project) => {
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
      imsUrlTemplate: 'https://example.com/ims/{HASH}.json',
    }));
    project.writeSyncData({
      'a.png': {
        cdnId: 'a',
      },
      'b.png': {
        cdnId: 'b',
      },
    });
    await withAgent(project, async (call) => {
      let input = {
        type: 'gallery',
        paths: ['./store/b.png', './store/a.png'],
      };
      let wrong = await call('cit_save_widget', {
        ...input,
        settings: {
          autoPlay: true,
        },
      });
      assert.match(wrong.data.error, /autoPlay[^]*autoplayInterval/);
      assert.ok((await call('cit_save_widget', {
        type: 'gallery',
      })).isError);
      assert.equal(fs.existsSync(path.join(project.folder, 'widgets')), false);

      let { data: { hash, code } } = await call('cit_save_widget', {
        ...input,
        settings: {
          loop: false,
        },
      });
      assert.equal(code, `<ims-viewer src-data="https://example.com/ims/${hash}.json"></ims-viewer>`);
      let saved = JSON.parse(fs.readFileSync(path.join(project.folder, `widgets/${hash}.json`), 'utf8'));
      assert.deepEqual(saved.cdnIdList, ['b', 'a']);
      assert.equal(saved.loop, false);

      let { data: widget } = await call('cit_widgets', {
        hash,
      });
      assert.deepEqual(widget.images, input.paths);
      // The settings of a widget can be sent back as they are
      assert.equal((await call('cit_save_widget', {
        type: widget.type,
        settings: widget.settings,
      })).data.hash, hash);
    });
  });

  testProject(TMP_DIR, 'goes back to an old version, but not over local changes', async (project) => {
    project.writeImage('a.png', 'first');
    await withAgent(project, async (call) => {
      await call('cit_sync');
      project.writeImage('a.png', 'second');
      await call('cit_sync');

      let input = {
        path: './store/a.png',
      };
      let { content } = await call('cit_image_versions', input);
      assert.deepEqual(content.map(({ type }) => type), ['text', 'image', 'text', 'image']);
      let [current, , old] = content.map(({ text }) => text && JSON.parse(text));
      assert.equal(current.version, 'id-2');
      assert.equal(current.isCurrent, true);
      assert.equal(old.version, 'id-1');
      assert.deepEqual(Buffer.from(content[3].data, 'base64'), createImage('first'));

      project.writeImage('a.png', 'not uploaded');
      let refused = await call('cit_restore_version', {
        ...input,
        version: old.version,
      });
      assert.match(refused.data.error, /not uploaded/);
      assert.equal(project.readSyncData()['./store/a.png'].cdnId, 'id-2');
      assert.deepEqual(fs.readFileSync(project.getImagePath('a.png')), createImage('not uploaded'));

      project.writeImage('a.png', 'second');
      let { data } = await call('cit_restore_version', {
        ...input,
        version: old.version,
      });
      assert.equal(data.previousVersion, 'id-2');
      let image = project.readSyncData()['./store/a.png'];
      assert.equal(image.cdnId, 'id-1');
      assert.deepEqual(image.oldVersions.map(({ cdnId }) => cdnId), ['id-2']);
      assert.deepEqual(fs.readFileSync(project.getImagePath('a.png')), createImage('first'));
      assert.match((await call('cit_restore_version', {
        ...input,
        version: 'other',
      })).data.error, /no such version/);
    });
  });

  testProject(TMP_DIR, 'uploads again only images that are missing on the CDN', async (project) => {
    ['kept', 'lost', 'changed', 'remote'].forEach((name) => project.writeImage(`${name}.png`, name));
    await withAgent(project, async (call) => {
      await call('cit_sync');
      let before = project.readSyncData();
      ['lost', 'changed', 'remote'].forEach((name) => project.stored.delete(before[`./store/${name}.png`].cdnId));
      fs.rmSync(project.getImagePath('remote.png'));

      let { data } = await call('cit_upload_again', {
        paths: ['./store/kept.png', './store/lost.png', './store/remote.png'],
      });
      assert.deepEqual(data.uploaded, [
        {
          path: './store/lost.png',
          hasNewId: true,
        },
      ]);
      assert.deepEqual(data.skipped.onCdnOrNotChecked, ['./store/kept.png']);
      assert.deepEqual(data.skipped.withoutSameLocalFile, ['./store/remote.png']);
      assert.equal(project.uploadsCount, 5);
      let after = project.readSyncData();
      assert.ok(project.stored.has(after['./store/lost.png'].cdnId));
      assert.equal(after['./store/kept.png'].cdnId, before['./store/kept.png'].cdnId);

      project.isUploadRefused = true;
      let failed = await call('cit_upload_again', {
        paths: ['./store/changed.png'],
      });
      assert.equal(failed.data.failed, 1);
      assert.deepEqual(failed.data.uploaded, []);
    });
  });

  testProject(TMP_DIR, 'lists widgets by name, also damaged ones, and refuses places that are not on the map', async (project) => {
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    project.writeSyncData({
      'cars/a.png': {
        cdnId: 'a',
      },
      'cars/b.png': {
        cdnId: 'b',
      },
    });
    await withAgent(project, async (call) => {
      await call('cit_save_widget', {
        type: 'gallery',
        paths: ['./store/cars/a.png', './store/cars/b.png'],
      });
      /** @param {object} settings */
      let saveMap = (settings) => call('cit_save_widget', {
        type: 'map',
        settings,
      });
      for (let settings of [
        {
          center: [500, 30],
        },
        {
          center: [50],
        },
        {
          zoom: 99,
        },
        {
          markers: [
            {
              lat: 50,
              lng: 200,
            },
          ],
        },
      ]) {
        assert.match((await saveMap(settings)).data.error, /not saved/);
      }
      assert.ok(!(await saveMap({
        center: [50.45, 30.52],
        zoom: 12,
        markers: [
          {
            lat: 50.45,
            lng: 30.52,
            label: 'Office',
          },
        ],
      })).isError);
      fs.writeFileSync(path.join(project.folder, 'widgets/broken.json'), '{');

      /** @param {object} [input] */
      let list = async (input) => (await call('cit_widgets', input)).data.widgets;
      let all = await list();
      assert.equal(all.length, 3);
      assert.ok(all.find(({ hash }) => hash === 'broken').error);
      assert.deepEqual((await list({
        query: 'cars',
      })).map(({ name, images }) => [name, images]), [['cars', 2]]);
      assert.deepEqual((await list({
        type: 'map',
      })).map(({ type }) => type), ['map']);
      assert.match((await call('cit_widgets', {
        hash: 'broken',
      })).data.error, /damaged/);
    });
  });
});
