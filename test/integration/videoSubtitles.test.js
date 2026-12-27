import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testVideos } from './testVideos.js';

const TMP_DIR = getTmpDir('test-video-subtitles');
const VIDEO = './cit-videos/a.mp4';
const HOUR = 3600;

/** @param {string} text */
let createVtt = (text) => `WEBVTT\n\n00:01.000 --> 00:02.000\n${text}\n`;

/**
 * @param {string} filePath
 * @param {string} text
 * @param {number} [age] - seconds since the last change
 */
function writeVtt(filePath, text, age = 0) {
  fs.writeFileSync(filePath, createVtt(text));
  let time = Date.now() / 1000 - age;
  fs.utimesSync(filePath, time, time);
}

describe('video subtitles', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testVideos(TMP_DIR, 'new files are sent at once, changed ones after a pause', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    writeVtt(getVideoPath('a.en.vtt'), 'first');
    await project.withDashboard(async (port) => {
      let getInfo = async () => (await (await fetch(`http://127.0.0.1:${port}/video-data/0.json`)).json())[VIDEO].subtitles.en;
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.subtitles?.en));
      assert.deepEqual(youtube.captions.get('caption-1'), {
        videoId: 'video-1',
        language: 'en',
        content: createVtt('first'),
      });
      assert.equal((await getInfo()).state, undefined);

      writeVtt(getVideoPath('a.en.vtt'), 'second');
      await waitUntil(async () => (await getInfo()).state === 'changed');
      assert.equal(youtube.captions.get('caption-1').content, createVtt('first'));

      writeVtt(getVideoPath('a.en.vtt'), 'third', HOUR);
      await waitUntil(() => youtube.captions.get('caption-1').content === createVtt('third'));
      assert.equal(youtube.captions.size, 1);

      // Also an old text, if the user returns to it now
      await waitUntil(() => Boolean(readVideos()[VIDEO].subtitles.en.oldHashes));
      writeVtt(getVideoPath('a.en.vtt'), 'first', HOUR);
      await waitUntil(() => youtube.captions.get('caption-1').content === createVtt('first'));
    });
  });

  testVideos(TMP_DIR, 'an older file does not replace new subtitles', async ({ project, youtube, getVideoPath, readVideos, dataPath }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    writeVtt(getVideoPath('a.en.vtt'), 'old', HOUR);
    await project.runCit('sync');
    // `cit sync` does not wait for the processing
    await project.runCit('sync');
    let getContent = () => youtube.captions.get('caption-1').content;
    assert.equal(getContent(), createVtt('old'));

    // Another computer has sent a new file, and its data comes with git
    let videos = readVideos();
    let { en } = videos[VIDEO].subtitles;
    videos[VIDEO].subtitles.en = {
      ...en,
      sha256: 'new',
      oldHashes: [en.sha256],
    };
    fs.writeFileSync(dataPath, JSON.stringify(videos));
    youtube.captions.get('caption-1').content = 'new';
    await project.runCit('sync');
    assert.equal(getContent(), 'new');

    writeVtt(getVideoPath('a.en.vtt'), 'newest');
    await project.runCit('sync');
    assert.equal(getContent(), createVtt('newest'));
  });

  testVideos(TMP_DIR, 'a new video gets the subtitles, the deletion removes them everywhere', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    writeVtt(getVideoPath('a.en.vtt'), 'text');
    writeVtt(getVideoPath('a.pt-BR.vtt'), 'texto');
    await project.withDashboard(async (port) => {
      await waitUntil(() => youtube.captions.size === 2);
      fs.writeFileSync(getVideoPath('a.mp4'), 'second');
      await sendCommand(port, 'UPLOAD_CHANGED', {
        collectionIndex: '0-video',
        selection: [VIDEO],
      });
      await waitUntil(() => readVideos()[VIDEO].subtitles['pt-BR'].videoId === 'video-2');
      assert.deepEqual([...youtube.captions.values()].map(({ videoId, language }) => `${videoId} ${language}`), [
        'video-1 en',
        'video-1 pt-BR',
        'video-2 en',
        'video-2 pt-BR',
      ]);

      await sendCommand(port, 'REMOVE_SUBTITLES', {
        collectionIndex: '0-video',
        imgPath: VIDEO,
        language: 'en',
      });
      assert.equal(youtube.captions.has('caption-3'), false);
      assert.equal(fs.existsSync(getVideoPath('a.en.vtt')), false);
      assert.deepEqual(Object.keys(readVideos()[VIDEO].subtitles), ['pt-BR']);

      await sendCommand(port, 'REMOVE', {
        collectionIndex: '0-video',
        selection: [VIDEO],
      });
      assert.equal(fs.existsSync(getVideoPath('a.pt-BR.vtt')), false);
    });
  });

  testVideos(TMP_DIR, 'refused subtitles are sent again only after a change', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('a.de.vtt'), 'no times');
    writeVtt(getVideoPath('a.en.vtt'), 'text');
    youtube.captions.set('own', {
      videoId: 'video-1',
      language: 'en',
      content: 'made on the website',
    });
    await project.withDashboard(async (port) => {
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.subtitles?.en));
      let { de, en } = readVideos()[VIDEO].subtitles;
      assert.match(de.error, /no texts with times/);
      assert.match(en.error, /already has other subtitles/);
      assert.equal(youtube.captions.get('own').content, 'made on the website');
      assert.equal(youtube.captions.size, 1);

      writeVtt(getVideoPath('a.de.vtt'), 'text', HOUR);
      await waitUntil(() => youtube.captions.size === 2);
      await waitUntil(() => !readVideos()[VIDEO].subtitles.de.error);

      youtube.captions.delete('own');
      await sendCommand(port, 'RETRY_SUBTITLES', {
        collectionIndex: '0-video',
        imgPath: VIDEO,
      });
      assert.equal(readVideos()[VIDEO].subtitles.en.error, undefined);
      assert.equal(youtube.captions.size, 2);
    });
  });

  testVideos(TMP_DIR, 'copies of a file share the subtitles of their video', async ({ project, youtube, getVideoPath, readVideos }) => {
    ['a', 'b'].forEach((name) => {
      fs.writeFileSync(getVideoPath(`${name}.mp4`), 'content');
      writeVtt(getVideoPath(`${name}.en.vtt`), 'text');
    });
    await project.withDashboard(async () => {
      let getTracks = () => Object.values(readVideos()).map(({ subtitles }) => subtitles?.en.trackId).filter(Boolean);
      await waitUntil(() => getTracks().length === 2);
      assert.deepEqual(getTracks(), ['caption-1', 'caption-1']);
      assert.equal(youtube.captions.size, 1);
    });
  });

  testVideos(TMP_DIR, 'a new file replaces the one of another type', async ({ project, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    writeVtt(getVideoPath('a.en.vtt'), 'text');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.subtitles?.en));
      let save = (/** @type {string} */ params) => fetch(`http://127.0.0.1:${port}/local-images/0-video?path=./cit-videos/a.en.srt${params}`, {
        method: 'PUT',
        body: '1\n00:00:01,000 --> 00:00:02,000\nnew\n',
      });
      assert.equal((await save('&replace')).status, 204);
      assert.equal(fs.existsSync(getVideoPath('a.en.srt')), true);
      assert.equal(fs.existsSync(getVideoPath('a.en.vtt')), false);
      assert.equal((await save('')).status, 400);
    });
  });
});
