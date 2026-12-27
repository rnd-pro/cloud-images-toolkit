import Symbiote from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { countTags } from '../../../iso/countTags.js';
import { getCountText } from '../../../iso/getCountText.js';
import { compareBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getCommonValue } from '../../getFacts.js';
import { getMetaUpdate } from '../../getMetaUpdate.js';
import { getItemName } from '../../library.js';
import { WsClient } from '../../WsClient.js';
import { styles } from './css.js';
import { template } from './tpl.js';

let fieldsCount = 0;

/** Description and tags of images, or of videos with the attribute `videos`: changes of one are saved at once, changes of several after a confirmation */
export class CitImageMeta extends Symbiote {

  /**
   * Description for several images, before it is applied
   * @type {string | undefined}
   */
  #newAlt;

  /** @type {Set<string>} */
  #addedTags = new Set();

  /** @type {Set<string>} */
  #removedTags = new Set();

  init$ = {
    altPlaceholder: '',
    /** @type {{ name: string, hint: string }[]} */
    tags: [],
    isMany: false,
    hasChanges: false,

    onAltInput: () => {
      if (this.$.isMany) {
        this.#newAlt = this.#altText;
        this.$.hasChanges = true;
      }
    },

    onAltChange: () => {
      if (!this.$.isMany) {
        this.#save({
          alt: this.#altText,
        });
      }
    },

    onFieldKey: (/** @type {KeyboardEvent & { target: HTMLElement }} */ e) => {
      if (e.key === 'Enter' && e.target === this.ref.alt) {
        e.preventDefault();
        this.ref.alt.blur();
      } else if (e.key === 'Escape') {
        this.ref.tag.value = '';
        this.#newAlt = undefined;
        this.#update(true);
        e.target.blur();
      }
    },

    onTagInput: () => {
      let names = this.ref.tag.value.split(',').map((name) => name.trim()).filter(Boolean);
      this.ref.tag.value = '';
      if (names.length) {
        this.#changeTags(names, []);
      }
    },

    onTagsClick: (e) => {
      let button = e.target.closest('button');
      let name = button?.closest('cit-tag').$.name;
      if (button?.hasAttribute('remove')) {
        this.#changeTags([], [name]);
      } else if (button) {
        this.#changeTags([name], []);
      }
    },

    onApply: () => {
      this.#save({
        alt: this.#newAlt,
        addedTags: [...this.#addedTags],
        removedTags: [...this.#removedTags],
      });
    },
  };

  get #altText() {
    return this.ref.alt.value.replace(/\s+/g, ' ').trim();
  }

  /** @returns {string[]} */
  get #selection() {
    let isUsed = isVideoId(this.$['^libraryId']) === this.hasAttribute('videos');
    return isUsed ? this.$['^selection'].filter((imgPath) => Object.hasOwn(this.$['^images'], imgPath)) : [];
  }

  /**
   * @param {string[]} added
   * @param {string[]} removed
   */
  #changeTags(added, removed) {
    if (!this.$.isMany) {
      this.#save({
        addedTags: added,
        removedTags: removed,
      });
      return;
    }
    this.#addedTags = this.#addedTags.difference(new Set(removed)).union(new Set(added));
    this.#removedTags = this.#removedTags.difference(new Set(added)).union(new Set(removed));
    this.#update();
  }

  #resetChanges() {
    this.#newAlt = undefined;
    this.#addedTags.clear();
    this.#removedTags.clear();
  }

  /** @param {import('../../getMetaUpdate.js').MetaChanges} changes */
  async #save(changes) {
    let images = this.$['^images'];
    let update = getMetaUpdate(images, this.#selection, changes);
    this.#resetChanges();
    if (!Object.keys(update).length) {
      this.#update(true);
      return;
    }
    this.$['^images'] = {
      ...images,
      ...Object.fromEntries(Object.entries(update).map(([imgPath, values]) => [imgPath, {
        ...images[imgPath],
        ...values,
      }])),
    };
    try {
      await WsClient.send({
        cmd: 'EDIT',
        data: {
          update,
          collectionIndex: this.$['^libraryId'],
          isSilent: !this.$.isMany,
        },
      });
    } catch {
      this.$['^images'] = images;
      this.$['^message'] = '🔴 Not saved: no connection to the CIT server.';
    }
  }

  /** @param {boolean} [isTextReplaced] - otherwise the text that is being typed stays */
  #update(isTextReplaced = false) {
    let selected = this.#selection.map((imgPath) => this.$['^images'][imgPath]);
    let size = selected.length;
    this.$.isMany = size > 1;
    this.$.hasChanges = this.#newAlt !== undefined || this.#addedTags.size + this.#removedTags.size > 0;
    if (!size) {
      return;
    }

    let alt = getCommonValue(selected.map((image) => image.alt || ''));
    if (isTextReplaced || this.#newAlt === undefined && document.activeElement !== this.ref.alt) {
      // The same value has to replace the typed text too
      this.ref.alt.value = alt || '';
    }
    this.$.altPlaceholder = size === 1 ? 'Description' : alt === undefined ? 'Different descriptions' : `Description for ${getCountText(size, getItemName(this.$['^libraryId']))}`;

    let tags = countTags(selected);
    this.#addedTags.forEach((name) => tags.set(name, size));
    this.#removedTags.forEach((name) => tags.delete(name));
    this.$.tags = [...tags].map(([name, count]) => ({
      name,
      hint: count < size ? `${count} of ${size}` : '',
    }));
  }

  #updateKnownTags() {
    let tags = [...countTags(Object.values(this.$['^images'])).keys()].sort(compareBySubNumber);
    this.ref.knownTags.replaceChildren(...tags.map((tag) => new Option(tag)));
  }

  renderCallback() {
    this.ref.knownTags.id = `cit-known-tags-${++fieldsCount}`;
    this.ref.tag.setAttribute('list', this.ref.knownTags.id);
    this.sub('^selection', () => {
      this.#resetChanges();
      this.#update(true);
    });
    this.sub('^images', () => {
      this.#update();
      this.#updateKnownTags();
    });
  }
}

CitImageMeta.rootStyles = styles;
CitImageMeta.template = template;

CitImageMeta.reg('cit-image-meta');
