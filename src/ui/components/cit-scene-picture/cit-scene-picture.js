import Symbiote, { html, css } from '@symbiotejs/symbiote';
import '../cit-preview/cit-preview.js';

/** Picture of a scene, or the icon of its widget */
export class ScenePicture extends Symbiote {

  init$ = {
    /** @type {string[]} */
    pictures: [],
    size: 60,
    icon: '',
    isBroken: false,
    hasPicture: false,
  };

  renderCallback() {
    this.sub('pictures', ({ length }) => {
      this.$.hasPicture = length > 0;
    });
  }
}

ScenePicture.rootStyles = css`
cit-scene-picture {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  background-color: var(--bg-well);
  border-radius: var(--radius-min);
  overflow: hidden;

  > * {
    grid-area: 1 / 1;
  }

  > span {
    place-self: center;
    font-size: var(--icon-size);
    color: var(--color-quiet);

    &[broken] {
      color: var(--color-warning);
    }

    &[hidden] {
      display: none;
    }
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}
`;

ScenePicture.template = html`
<cit-preview ${{'@hidden': '!hasPicture', '$.size': 'size', '$.content': 'pictures'}}></cit-preview>
<span class="material-symbols-outlined" ${{'@hidden': 'hasPicture', '@broken': 'isBroken'}}>{{icon}}</span>
`;

ScenePicture.reg('cit-scene-picture');
