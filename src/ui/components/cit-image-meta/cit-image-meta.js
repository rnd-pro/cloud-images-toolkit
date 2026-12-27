import Symbiote from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { countTags } from '../../../iso/countTags.js';
import { getCountText } from '../../../iso/getCountText.js';
import { compareBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getCommonValue } from '../../getFacts.js';
import { getMetaUpdate } from '../../getMetaUpdate.js';
import { getItemName } from '../../library.js';
import { requestDescription } from '../../requestDescription.js';
import '../cit-tags/cit-tags.js';
import { styles } from './css.js';
import { template } from './tpl.js';

let fieldsCount = 0;

/**
 * Description and tags of images, or of videos with the attribute `videos`: changes of one are saved at once,
 * changes of several and suggested texts after a confirmation
 */
export class CitImageMeta extends Symbiote {

  /**
   * Description that is not saved yet: for several images, or a suggested one
   * @type {string | undefined}
   */
  #newAlt;

  /** @type {Set<string>} */
  #addedTags = new Set();

  /** @type {Set<string>} */
  #removedTags = new Set();

  /**
   * Tags of the collection
   * @type {Set<string>}
   */
  #knownTags = new Set();

  /**
   * Images that wait for a suggestion
   * @type {Set<string>}
   */
  #asked = new Set();

  init$ = {
    altPlaceholder: '',
    /** @type {import('../cit-tags/cit-tags.js').TagItem[]} */
    tags: [],
    isMany: false,
    hasChanges: false,
    canSuggest: false,
    isAsking: false,
    /** The fields have texts of the AI service */
    isSuggested: false,
    suggestText: '',

    onAltInput: () => {
      if (this.#isWaiting) {
        this.#newAlt = this.#altText;
        this.$.hasChanges = true;
      }
    },

    onAltChange: () => {
      if (!this.#isWaiting) {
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
        if (this.$.isSuggested) {
          this.#resetChanges();
        }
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

    onTagAdd: (/** @type {string} */ name) => {
      this.#changeTags([name], []);
    },

    onTagRemove: (/** @type {string} */ name) => {
      this.#changeTags([], [name]);
    },

    onSuggest: () => {
      let selection = this.#selection;
      if (this.$.isMany) {
        this.$['^onTextsSuggest'](selection);
      } else {
        this.#suggest(selection[0]);
      }
    },

    onDiscard: () => {
      this.#resetChanges();
      this.#update(true);
    },

    onApply: () => {
      this.#save({
        alt: this.#newAlt,
        addedTags: [...this.#addedTags],
        removedTags: [...this.#removedTags],
      });
    },
  };

  /** The changes are saved with a button */
  get #isWaiting() {
    return this.$.isMany || this.$.isSuggested;
  }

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
    if (!this.#isWaiting) {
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
    this.$.isSuggested = false;
  }

  /** @param {string} imgPath */
  async #suggest(imgPath) {
    let libraryId = this.$['^libraryId'];
    this.#asked.add(imgPath);
    this.#update();
    try {
      let { alt, tags } = await requestDescription(libraryId, imgPath);
      // Another image can be selected already
      if (this.$['^libraryId'] === libraryId && String(this.#selection) === imgPath) {
        this.#newAlt = alt;
        this.#addedTags = new Set(tags);
        this.#removedTags.clear();
        this.ref.alt.value = alt;
        this.$.isSuggested = true;
      }
    } catch (error) {
      this.$['^message'] = `🔴 ${error.message}`;
    }
    this.#asked.delete(imgPath);
    this.#update();
  }

  /** @param {import('../../getMetaUpdate.js').MetaChanges} changes */
  #save(changes) {
    let update = getMetaUpdate(this.$['^images'], this.#selection, changes);
    this.#resetChanges();
    if (Object.keys(update).length) {
      this.$['^saveMeta'](update, !this.$.isMany);
    } else {
      this.#update(true);
    }
  }

  /** @param {boolean} [isTextReplaced] - otherwise the text that is being typed stays */
  #update(isTextReplaced = false) {
    let selected = this.#selection.map((imgPath) => this.$['^images'][imgPath]);
    let size = selected.length;
    this.$.isMany = size > 1;
    this.$.isAsking = size === 1 && this.#asked.has(this.#selection[0]);
    this.$.canSuggest = this.$['^hasAiService'] && !this.hasAttribute('videos') && !this.$.isSuggested;
    this.$.suggestText = this.$.isAsking ? 'Asking...' : this.$.isMany ? 'Suggest...' : 'Suggest';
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
      isNew: this.#addedTags.has(name) && !this.#knownTags.has(name),
    }));
  }

  #updateKnownTags() {
    this.#knownTags = new Set([...countTags(Object.values(this.$['^images'])).keys()].sort(compareBySubNumber));
    this.ref.knownTags.replaceChildren(...[...this.#knownTags].map((tag) => new Option(tag)));
  }

  renderCallback() {
    this.ref.knownTags.id = `cit-known-tags-${++fieldsCount}`;
    this.ref.tag.setAttribute('list', this.ref.knownTags.id);
    this.sub('^selection', () => {
      this.#resetChanges();
      this.#update(true);
    });
    this.sub('^images', () => {
      this.#updateKnownTags();
      this.#update();
    });
  }
}

CitImageMeta.rootStyles = styles;
CitImageMeta.template = template;

CitImageMeta.reg('cit-image-meta');
