let isMac = /mac|iphone|ipad/i.test(navigator.platform);

const COMMAND = isMac ? '⌘' : 'Ctrl';
const SHIFT = isMac ? '⇧' : 'Shift';

/**
 * @typedef {Object} ShortcutGroup
 * @property {string} name
 * @property {[string, ...string[][]][]} rows - an action and its keys, with all ways to do it
 */

/**
 * What `shortcuts.js` and the components do
 * @type {ShortcutGroup[][]}
 */
export const SHORTCUT_COLUMNS = [
  [
    {
      name: 'Folders and lists',
      rows: [
        ['Open', ['Enter'], ['Space']],
        ['Folder above', ['Backspace']],
        ['Select all', [COMMAND, 'A']],
        ['Add to the selection', [COMMAND, 'Click']],
        ['Select a range', [SHIFT, 'Click']],
        ['Deselect', ['Esc']],
        ['Copy the edits of an image', [COMMAND, 'C']],
        ['Paste the edits to the selected images', [COMMAND, 'V']],
      ],
    },
    {
      name: 'Map of a story',
      rows: [
        ['Open the selected scene', ['Enter']],
        ['Zoom', ['+', '−'], [COMMAND, 'Wheel']],
        ['Whole map', ['0']],
        ['Actual size', ['1']],
      ],
    },
    {
      name: 'Everywhere',
      rows: [
        ['This list', ['?']],
      ],
    },
  ],
  [
    {
      name: 'Opened image',
      rows: [
        ['Previous, next', ['←', '→']],
        ['Play, pause', ['Space']],
        ['Zoom', ['+', '−'], [COMMAND, 'Wheel']],
        ['Whole image', ['0']],
        ['Actual size', ['1']],
        ['Crop and rotate', ['C']],
        ['Light and color', ['L']],
        ['Watermark', ['W']],
        ['Compare the changes with the original', ['O']],
        ['Close', ['Esc'], ['Backspace']],
      ],
    },
    {
      name: 'Opened video',
      rows: [
        ['Play, pause', ['Space']],
        ['Previous, next frame', ['←', '→']],
        ['One second back, forward', [SHIFT, '←', '→']],
        ['Sound', ['M']],
        ['Subtitles', ['C']],
      ],
    },
    {
      name: 'Editors of images, widgets and stories',
      rows: [
        ['Save', [COMMAND, 'S']],
        ['Undo', [COMMAND, 'Z']],
        ['Redo', [SHIFT, COMMAND, 'Z']],
        ['Remove the selected images, hotspot or position', ['Delete']],
        ['Close', ['Esc']],
      ],
    },
  ],
];

export default SHORTCUT_COLUMNS;
