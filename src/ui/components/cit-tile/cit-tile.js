import Symbiote, { html, css } from '@symbiotejs/symbiote';
import '../cit-preview/cit-preview.js';

export class CitTile extends Symbiote {

  init$ = {
    id: '',
    name: '',
    count: '',
    /** @type {string[]} */
    content: [],
    size: 0,
    isFolder: false,
    isEdited: false,
    isSelected: false,
    /** Icon of the unfinished work or of the kind */
    mark: '',
    state: '',
    isPale: false,
    hasPicture: true,
    hint: '',
    isVideo: false,
    isChanged: false,
    /** Name of the service of a video that is not moved to the current one */
    otherService: '',
    duration: '',
    status: '',
    statusIcon: '',
    /** Width of the bar */
    progress: '',
  };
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

    &[selected] {
      box-shadow: var(--shadow-selected);
      color: var(--color-2);
    }
  }

  [picture] {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    position: relative;

    &[pale] img {
      opacity: .35;
    }
  }

  [mark] {
    position: absolute;
    right: 5px;
    bottom: 5px;
    display: grid;
    place-items: center;
    width: var(--ui-size-min);
    height: var(--ui-size-min);
    background-color: rgba(0, 0, 0, .75);
    border-radius: 50%;
    font-size: var(--icon-size-min);

    &[mark='running'] {
      animation: spin 1.5s linear infinite;
    }

    &[mark='failed'] {
      color: var(--color-warning);
    }

    &:empty {
      display: none;
    }
  }

  [picture][empty] > [mark] {
    inset: 0;
    width: auto;
    height: auto;
    background: none;
    color: var(--color-quiet);
    font-size: 48px;
  }

  [video] [picture] {
    align-self: center;
    aspect-ratio: 16 / 9;
    background-color: var(--color-1);
    border-radius: 2px;
  }

  [badge] {
    position: absolute;
    right: 4px;
    bottom: 4px;
    padding: 0 5px;
    background-color: rgba(0, 0, 0, .75);
    border-radius: var(--radius-min);
    color: var(--color-2);
    font-variant-numeric: tabular-nums;

    &[changed] {
      right: auto;
      left: 4px;
      color: var(--color-warning);
    }

    &[service] {
      inset: 4px auto auto 4px;
    }

    &[hidden],
    &:empty {
      display: none;
    }
  }

  [process] {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;

    &[hidden] {
      display: none;
    }

    [icon='error'] {
      color: var(--color-warning);
    }

    [icon='progress_activity'] {
      animation: spin 1.5s linear infinite;
    }
  }

  [bar] {
    width: 60%;
    height: 3px;
    background-color: rgba(255, 255, 255, .2);
    border-radius: 2px;
    overflow: hidden;

    &[hidden] {
      display: none;
    }

    div {
      height: 100%;
      background-color: var(--color-value);
    }
  }

  [folder] cit-preview {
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

    > span {
      color: rgba(0, 0, 0, .5);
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

    &[edited]::after {
      content: 'tune';
      font: 300 16px/1 'Material Symbols Outlined';
      color: var(--color-quiet);
    }
  }
}
`;

CitTile.template = html`
<div tile ${{'@folder': 'isFolder', '@video': 'isVideo', '@selected': 'isSelected', '@title': 'hint'}}>
  <div picture ${{'@pale': 'isPale', '@empty': '!hasPicture'}}>
    <cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
    <span class="material-symbols-outlined" ${{'@mark': 'state'}}>{{mark}}</span>
    <div process ${{'@hidden': '!status'}}>
      <span class="material-symbols-outlined" ${{'@icon': 'statusIcon'}}>{{statusIcon}}</span>
      <div>{{status}}</div>
      <div bar ${{'@hidden': '!progress'}}><div ${{'style.width': 'progress'}}></div></div>
    </div>
    <span badge>{{duration}}</span>
    <span badge changed ${{'@hidden': '!isChanged'}}>Changed</span>
    <span badge service>{{otherService}}</span>
  </div>
  <div name ${{'@edited': 'isEdited'}}><span>{{name}}</span><small>{{count}}</small></div>
</div>
`;

CitTile.reg('cit-tile');
