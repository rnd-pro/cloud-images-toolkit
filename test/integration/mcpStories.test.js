import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT, testProject } from './TestProject.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-mcp-stories');

describe('MCP story tools', () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'creates and changes stories, but never over a change of someone else', async (project) => {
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
      let [gallery, pano] = await Promise.all(['gallery', 'pano'].map(async (type) => (await call('cit_save_widget', {
        type,
        paths: type === 'pano' ? ['./store/a.png'] : ['./store/a.png', './store/b.png'],
      })).data.hash));
      let scenes = [
        {
          id: 'hall',
          name: 'Hall',
          widget: pano,
          spots: [
            {
              label: 'Pump',
              scene: 'pump',
              x: .75,
              y: .25,
            },
          ],
        },
        {
          id: 'pump',
          name: 'Pump',
          widget: gallery,
          spots: [
            {
              label: 'Back',
              scene: 'hall',
            },
          ],
        },
      ];
      let storiesFolder = path.join(project.folder, 'widgets/stories');

      let wrong = await call('cit_save_story', {
        name: 'Tour',
        scenes: [
          {
            ...scenes[0],
            spots: [
              {
                label: 'Pump',
                scene: 'unknown',
              },
              {
                label: 'Page',
                url: 'javascript:alert(1)',
              },
            ],
          },
          {
            ...scenes[1],
            widget: 'unknown',
          },
        ],
      });
      assert.match(wrong.data.error, /no scene "unknown"[^]*address of the page[^]*no widget/);
      assert.equal(fs.existsSync(storiesFolder), false);

      let { data: created } = await call('cit_save_story', {
        name: 'Tour',
        scenes,
      });
      assert.equal(created.id, 'tour');
      assert.match(created.code, /stories\/tour\/start\.json/);
      assert.deepEqual(created.problems.map(({ scene, spot }) => [scene, spot]), [['pump', 'hall']]);
      let hotspots = JSON.parse(fs.readFileSync(path.join(storiesFolder, 'tour/start-hotspots.json'), 'utf8'));
      assert.deepEqual(hotspots.spots[0].anchor, {
        yaw: 90,
        pitch: 45,
      });

      let { data: story } = await call('cit_stories', {
        id: 'tour',
      });
      assert.equal(story.revision, created.revision);
      assert.deepEqual((await call('cit_widgets', {
        hash: gallery,
      })).data.stories, ['tour']);

      // The story can be sent back as it is
      assert.equal((await call('cit_save_story', {
        id: story.id,
        revision: story.revision,
        name: story.name,
        scenes: story.scenes,
      })).data.revision, story.revision);

      let changed = {
        id: 'tour',
        name: 'New tour',
        scenes: [story.scenes[0], {
          ...story.scenes[1],
          spots: [
            {
              ...story.scenes[1].spots[0],
              positions: {
                1: {
                  x: .1,
                  y: .2,
                },
              },
            },
          ],
        }],
      };
      assert.match((await call('cit_save_story', changed)).data.error, /cit_stories first/);
      let saved = await call('cit_save_story', {
        ...changed,
        revision: story.revision,
      });
      assert.deepEqual(saved.data.problems, []);
      let [spot] = JSON.parse(fs.readFileSync(path.join(storiesFolder, 'tour/story.json'), 'utf8')).scenes[1].spots;
      assert.deepEqual(spot, {
        id: 'hall',
        label: 'Back',
        scene: 'hall',
        positions: {
          1: {
            x: .1,
            y: .2,
          },
        },
        ranges: [[1, 1]],
      });

      let late = await call('cit_save_story', {
        ...changed,
        name: 'Late',
        revision: story.revision,
      });
      assert.match(late.data.error, /changed in the meantime/);
      let { data: { stories } } = await call('cit_stories');
      assert.deepEqual(stories.map(({ id, name, scenes: count, links }) => [id, name, count, links]), [['tour', 'New tour', 2, 2]]);
    });
  });
});
