import Symbiote from '@symbiotejs/symbiote';
import { AI_SERVICES, MAX_AI_PICTURES } from '../../../iso/aiServices.js';
import { getCountText } from '../../../iso/getCountText.js';
import { formatTime, getPriceText, getReadyServices, getUsedSettings, isReady } from '../../aiItems.js';
import { formatSize } from '../../getFacts.js';
import { initBlocks } from '../../initBlocks.js';
import '../cit-facts/cit-facts.js';
import '../cit-navigator/cit-navigator.js';
import '../cit-preview/cit-preview.js';
import '../cit-setting-list/cit-setting-list.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** @typedef {import('../../aiItems.js').AiItem} AiItem */

const MAX_THUMBS = 10;
const THUMB_SIZE = 60;

/** @param {string[]} values */
let getOptions = (values) => Object.fromEntries(values.map((value) => [value, value]));

/** @param {string} id */
let createThumb = (id) => ({
  id,
  content: [id],
  size: THUMB_SIZE,
});

/** The request to the AI service, and the selected results */
export class AiPanel extends Symbiote {

  init$ = {
    promptHint: '',
    /** @type {ReturnType<typeof createThumb>[]} */
    references: [],
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    settings: [],
    problem: '',
    price: '',
    canStart: false,
    hasSelection: false,
    subject: '',
    /** @type {string[]} */
    previewContent: [],
    hasPreview: false,
    /** @type {ReturnType<typeof createThumb>[]} */
    thumbs: [],
    hasThumbs: false,
    error: '',
    /** @type {import('../../getFacts.js').Fact[]} */
    facts: [],
    hasFacts: false,
    hasReady: false,

    onPromptInput: (e) => {
      this.$['^aiPrompt'] = e.target.value;
    },

    onReferenceClick: (e) => {
      if (e.target.closest('button')) {
        this.$['^onAiReferenceRemove'](e.target.closest('cit-ai-reference').$.id);
      }
    },

    onSetting: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.$['^aiSettings'] = {
        ...this.$['^aiSettings'],
        [id]: id === 'count' ? Number(value) : value,
      };
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'ai');
  }

  #updateRequest = () => {
    /** @type {AiData | null} */
    let data = this.$['^aiData'];
    if (!data?.services.length) {
      return;
    }
    let settings = getUsedSettings(data, this.$['^aiSettings']);
    let { service, aspectRatio, size, quality, count, isTransparent } = settings;
    let { aspectRatios, sizes, qualities } = AI_SERVICES[service];
    let ready = getReadyServices(data);
    this.$.settings = [
      ...ready.length > 1 ? [
        {
          id: 'service',
          name: 'Service',
          control: 'select',
          options: Object.fromEntries(ready.map((item) => [item.service, AI_SERVICES[item.service].name])),
          value: service,
        },
      ] : [],
      {
        id: 'aspectRatio',
        name: 'Format',
        control: 'select',
        options: {
          '': 'Auto',
          ...getOptions(aspectRatios),
        },
        value: aspectRatio,
      },
      {
        id: 'size',
        name: 'Size',
        control: 'select',
        options: getOptions(sizes),
        value: size,
      },
      ...qualities ? [
        {
          id: 'quality',
          name: 'Quality',
          control: 'select',
          options: qualities,
          value: quality,
        },
      ] : [],
      {
        id: 'count',
        name: 'Images',
        control: 'select',
        options: getOptions(Array.from({
          length: MAX_AI_PICTURES,
        }, (_, i) => String(i + 1))),
        value: String(count),
      },
      {
        id: 'isTransparent',
        name: 'Transparent background',
        control: 'switch',
        value: isTransparent,
      },
    ];
    this.$.problem = ready.length ? '' : data.services[0].error;
    this.$.price = getPriceText(data, settings);
    this.$.canStart = Boolean(this.$['^aiPrompt'].trim()) && ready.length > 0 && !this.$['^isAiStarting'];
  };

  /** @param {AiItem} item */
  #showItem({ id, request, picture }) {
    let { savedAs = '', type = '' } = picture;
    let isSaved = this.$['^isInCollection'](savedAs);
    this.$.subject = isSaved ? savedAs.split('/').pop() : formatSize(picture);
    this.$.facts = [
      {
        name: 'Size',
        text: formatSize(picture),
        value: '',
      },
      {
        name: 'File',
        text: type.toUpperCase(),
        value: '',
      },
      {
        name: 'Made',
        text: formatTime(request.date),
        value: '',
      },
      {
        name: 'Model',
        text: request.model,
        value: request.model,
      },
      {
        name: 'Saved as',
        text: isSaved ? savedAs : '',
        value: savedAs,
      },
    ].filter(({ text }) => text);
    this.$.previewContent = picture.state ? [] : [id];
  }

  #updateSelection = () => {
    /** @type {AiItem[]} */
    let items = this.$['^selection'].map((/** @type {string} */ id) => this.$['^aiItems'][id]).filter(Boolean);
    let isOne = items.length === 1;
    this.$.facts = [];
    this.$.previewContent = [];
    if (isOne) {
      this.#showItem(items[0]);
    } else {
      this.$.subject = getCountText(items.length, 'picture');
    }
    this.$.hasSelection = items.length > 0;
    this.$.hasPreview = this.$.previewContent.length > 0;
    this.$.hasThumbs = items.length > 1;
    this.$.thumbs = isOne ? [] : items.slice(0, MAX_THUMBS).map(({ id, picture }) => ({
      ...createThumb(id),
      content: picture.state ? [] : [id],
    }));
    this.$.error = isOne && items[0].picture.error || '';
    this.$.hasFacts = this.$.facts.length > 0;
    this.$.hasReady = items.some(isReady);
  };

  /** A new text replaces the old one */
  focusPrompt() {
    this.ref.prompt.focus();
    this.ref.prompt.select();
  }

  renderCallback() {
    initBlocks(this);

    ['^aiData', '^aiSettings', '^aiPrompt', '^isAiStarting'].forEach((name) => {
      this.sub(name, this.#updateRequest, false);
    });
    this.#updateRequest();

    this.sub('^aiPrompt', (prompt) => {
      // The cursor stays in the text that is being typed
      if (this.ref.prompt.value !== prompt) {
        this.ref.prompt.value = prompt;
      }
    });

    this.sub('^aiReferences', (/** @type {string[]} */ ids) => {
      this.$.references = ids.map(createThumb);
      this.$.promptHint = ids.length ? 'What should be changed or made from these pictures?' : 'What should the picture show?';
    });

    ['^selection', '^aiItems', '^images', '^tasks'].forEach((name) => {
      this.sub(name, this.#updateSelection, false);
    });
  }
}

AiPanel.rootStyles = styles;
AiPanel.template = template;

AiPanel.reg('cit-ai-panel');
