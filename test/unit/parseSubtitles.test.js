import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseSubtitles } from '../../src/iso/parseSubtitles.js';
import { parseSubtitlePath } from '../../src/iso/subtitleFiles.js';

const CUES = [
  {
    start: 1.5,
    end: 4,
    text: 'The pump & the motor',
  },
  {
    start: 3605.25,
    end: 3607,
    text: 'Two\nlines',
  },
];

describe('subtitles', () => {
  it('are read from WebVTT, without notes, styles and positions', () => {
    assert.deepEqual(parseSubtitles(`\uFEFFWEBVTT - Tour

STYLE
::cue { color: red }

NOTE 00:01 is the start

01:00:05.250 --> 01:00:07.000
Two
lines

intro
00:01.500 --> 00:04.000 line:80% align:left
<v Anna>The <i>pump</i> &amp; the motor</v>

00:09.000 --> 00:08.000
Wrong times
`), CUES);
  });

  it('are read from SubRip', () => {
    assert.deepEqual(parseSubtitles('1\r\n00:00:01,500 --> 00:00:04,000\r\n{\\an8}The <b>pump</b> & the motor\r\n\r\n2\r\n01:00:05,250 --> 01:00:07,000\r\nTwo\r\nlines\r\n'), CUES);
    assert.deepEqual(parseSubtitles('Only a text'), []);
  });

  it('have the language in the name of the file', () => {
    assert.deepEqual(parseSubtitlePath('./cit-videos/day 1.a/pump.tour.pt-BR.VTT'), {
      basePath: './cit-videos/day 1.a/pump.tour',
      language: 'pt-BR',
      type: 'vtt',
    });
    ['./cit-videos/tour.vtt', './cit-videos/a.en/tour.vtt', './cit-videos/tour.final.vtt', './cit-videos/tour.en.mp4'].forEach((path) => {
      assert.equal(parseSubtitlePath(path), null, path);
    });
  });
});
