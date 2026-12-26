import Symbiote from '@symbiotejs/symbiote';
import { formatDate, formatSize } from '../../getFacts.js';
import '../cit-preview/cit-preview.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const PICTURE_SIZE = 150;

/** @param {number} bytes */
let formatFileSize = (bytes) => bytes < 1e6 ? `${Math.ceil(bytes / 1e3)} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

/** @param {string[]} facts */
let joinFacts = (...facts) => facts.filter(Boolean).join(', ');

/** Files with the names of existing images: nothing is replaced without a confirmation */
export class ReplaceDialog extends Symbiote {

  /** @type {import('../../uploadPlan.js').UploadFile[]} */
  #files = [];

  /**
   * Paths of the files that are not used
   * @type {Set<string>}
   */
  #skipped = new Set();

  init$ = {
    caption: '',
    folderName: '',
    rows: [],
    replaceText: '',
    hasFiles: false,

    onRowChange: (e) => {
      let row = e.target.closest('cit-replace-row');
      row.$.isSkipped = !e.target.checked;
      if (!this.#skipped.delete(row.$.id)) {
        this.#skipped.add(row.$.id);
      }
      this.#updateButtons();
    },

    onPictureLoad: (e) => {
      let { naturalWidth, naturalHeight } = e.target;
      let row = e.target.closest('cit-replace-row');
      row.$.newFacts = joinFacts(formatSize({
        width: naturalWidth,
        height: naturalHeight,
      }), row.$.fileSize);
    },

    onReplaceClick: () => {
      this.$['^onReplace'](this.#usedFiles);
      this.ref.dialog.close();
    },

    onKeepBothClick: () => {
      this.$['^onKeepBoth'](this.#usedFiles);
      this.ref.dialog.close();
    },

    onCancel: () => {
      this.ref.dialog.close();
    },

    onClose: () => {
      // The event is late, the next files can be here already
      if (!this.ref.dialog.open) {
        this.#reset();
      }
    },
  };

  get #usedFiles() {
    return this.#files.filter(({ imgPath }) => !this.#skipped.has(imgPath));
  }

  #reset() {
    this.$.rows.forEach(({ picture }) => URL.revokeObjectURL(picture));
    this.$.rows = [];
    this.#files = [];
    this.#skipped.clear();
  }

  #updateButtons() {
    let { length } = this.#usedFiles;
    this.$.replaceText = `Replace ${length} ${length === 1 ? 'image' : 'images'}`;
    this.$.hasFiles = length > 0;
  }

  /** @param {import('../../uploadPlan.js').UploadFile} file */
  #getRow({ imgPath, file }) {
    /** @type {CloudImageDescriptor | undefined} */
    let image = this.$['^images'][imgPath];
    let fileSize = formatFileSize(file.size);
    return {
      id: imgPath,
      name: imgPath.replace(this.$['^folder'], ''),
      content: [
        imgPath,
      ],
      size: PICTURE_SIZE,
      picture: URL.createObjectURL(file),
      oldFacts: image ? joinFacts(formatSize(image), formatDate(image.uploadDate)) : 'Not uploaded yet',
      newFacts: fileSize,
      fileSize,
      isSkipped: false,
    };
  }

  renderCallback() {
    this.sub('^conflicts', (/** @type {import('../../uploadPlan.js').UploadFile[]} */ files) => {
      if (!files.length) {
        return;
      }
      this.#reset();
      this.#files = files;
      this.$.caption = files.length === 1 ? '1 file is already in' : `${files.length} files are already in`;
      this.$.folderName = this.$['^folder'].split('/').at(-2);
      this.$.rows = files.map((file) => this.#getRow(file));
      this.#updateButtons();
      this.ref.dialog.showModal();
    });
  }
}

ReplaceDialog.rootStyles = styles;
ReplaceDialog.template = template;

ReplaceDialog.reg('cit-replace-dialog');
