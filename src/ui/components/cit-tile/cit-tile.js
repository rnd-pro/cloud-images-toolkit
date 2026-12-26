import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** A folder can have hundreds of pictures, these are enough to turn an object */
const MAX_FRAMES = 24;

/** The pointer that only crosses a folder does not load its pictures */
const FRAMES_DELAY = 150;

export class CitTile extends Symbiote {

  /** @type {HTMLImageElement[]} */
  #frames = [];

  /** @type {number} */
  #framesTimeout;

  init$ = {
    id: '',
    name: '',
    src: '',
    frameSrc: '',
    count: '',
    /** @type {string[]} */
    content: [],
    isFolder: false,
    isSelected: false,
    isCurrent: false,
    isBroken: false,

    onLoad: () => {
      this.$.isBroken = false;
    },

    onError: () => {
      this.$.isBroken = true;
    },
  };

  #loadFrames() {
    let { content } = this.$;
    let count = Math.min(content.length, MAX_FRAMES);
    this.#frames = Array.from({
      length: count,
    }, (_, index) => {
      let image = new Image();
      image.src = this.$['^getPreview'](content[Math.floor(index * content.length / count)]);
      return image;
    });
  }

  renderCallback() {
    this.sub('src', (src) => {
      this.$.frameSrc = src;
    });

    this.onpointerenter = () => {
      if (this.$.isFolder && this.$.content.length > 1) {
        this.#framesTimeout = window.setTimeout(() => this.#loadFrames(), FRAMES_DELAY);
      }
    };

    this.onpointermove = (e) => {
      let { left, width } = this.getBoundingClientRect();
      let frame = this.#frames[Math.floor((e.clientX - left) / width * this.#frames.length)];
      if (frame?.naturalWidth) {
        this.$.frameSrc = frame.src;
      }
    };

    this.onpointerleave = () => {
      window.clearTimeout(this.#framesTimeout);
      this.#frames = [];
      this.$.frameSrc = this.$.src;
    };
  }

  destroyCallback() {
    window.clearTimeout(this.#framesTimeout);
  }
}

CitTile.rootStyles = css`
cit-tile {
  display: block;
  min-width: 0;
  user-select: none;

  [tile] {
    display: grid;
    grid-template: minmax(0, 1fr) 16px / minmax(0, 1fr);
    gap: 4px;
    height: 100%;
    padding: 6px;
    background-color: var(--bg-well);
    border-radius: var(--radius-mid);
    color: var(--color-text);
    font-size: var(--text-min);
    line-height: 16px;
    position: relative;

    &[selected] {
      box-shadow: var(--shadow-selected);
      color: var(--color-2);
    }

    &[current]::after {
      content: '';
      position: absolute;
      left: 6px;
      right: 6px;
      bottom: 2px;
      height: 3px;
      background-color: var(--color-current);
      border-radius: 2px;
    }
  }

  [pic] {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    position: relative;

    img {
      display: block;
      min-width: 0;
      min-height: 0;
      max-width: 100%;
      max-height: 100%;
      background: var(--ground);
      border-radius: 2px;
    }

    &[broken] {
      img {
        display: none;
      }

      &::after {
        content: 'broken_image';
        font: 300 var(--icon-size)/1 'Material Symbols Outlined';
        color: var(--color-quiet);
      }
    }
  }

  [folder] {
    [pic] {
      margin-top: 7px;
      padding: 6px;
      background-color: var(--color-folder);
      border-radius: 0 var(--radius-min) var(--radius-mid) var(--radius-mid);

      &::before {
        content: '';
        position: absolute;
        left: 0;
        bottom: calc(100% - 1px);
        width: 42%;
        height: 8px;
        background-color: inherit;
        border-radius: var(--radius-min) var(--radius-min) 0 0;
      }

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: var(--radius-mid);
      }

      &[broken]::after {
        color: rgba(0, 0, 0, .5);
      }
    }
  }

  [name] {
    display: flex;
    gap: 6px;
    white-space: nowrap;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    small {
      margin-left: auto;
      font-size: inherit;
      color: var(--color-quiet);
    }
  }
}
`;

CitTile.template = html`
<div tile ${{'@folder': 'isFolder', '@selected': 'isSelected', '@current': 'isCurrent', '@title': 'id'}}>
  <div pic ${{'@broken': 'isBroken'}}>
    <img decoding="async" draggable="false" ${{src: 'frameSrc', onload: 'onLoad', onerror: 'onError'}}>
  </div>
  <div name><span>{{name}}</span><small>{{count}}</small></div>
</div>
`;

CitTile.reg('cit-tile');
