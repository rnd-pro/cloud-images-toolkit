import Symbiote, { html, css } from '@symbiotejs/symbiote';
import '../cit-preview/cit-preview.js';

/** A few images look like usual thumbnails, a lot of them like a film */
const THUMB_WIDTH = 72;
const FRAME_WIDTH = 54;

/** @typedef {{ content: string[], size: number }} FilmFrame */

/**
 * @param {string[]} images
 * @param {number} lineWidth
 * @returns {{ frames: FilmFrame[], isFilm: boolean, width: number }} frames that fit into the line, and the width that they need
 */
export function getFilm(images, lineWidth) {
  let maxCount = Math.max(1, Math.floor(lineWidth / FRAME_WIDTH));
  let count = Math.min(images.length, maxCount);
  return {
    frames: Array.from({
      length: count,
    }, (_, index) => ({
      content: [images[Math.floor(index * images.length / count)]],
      size: THUMB_WIDTH,
    })),
    isFilm: images.length > maxCount,
    width: count * THUMB_WIDTH,
  };
}

/** Images in one line, the height is in `--frame-height` */
export class Film extends Symbiote {

  init$ = {
    /** @type {FilmFrame[]} */
    frames: [],
    isFilm: false,
  };
}

Film.rootStyles = css`
cit-film {
  display: block;

  &[hidden] {
    display: none;
  }

  > div {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    height: var(--frame-height);
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
    overflow: hidden;
  }

  cit-preview {
    height: var(--frame-height);
    padding: 2px;
    pointer-events: none;
  }

  [film] {
    background: var(--ground);

    cit-preview {
      padding: 0;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 0;
      }
    }
  }
}
`;

Film.template = html`
<div itemize="frames" item-tag="cit-preview" ${{'@film': 'isFilm'}}></div>
`;

Film.reg('cit-film');
