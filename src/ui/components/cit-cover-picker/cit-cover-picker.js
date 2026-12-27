import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getLibraryConfig } from '../../library.js';
import '../cit-image-picker/cit-image-picker.js';

/** The window with the images of a collection for the Video tab, where the dashboard works with videos */
export class CoverPicker extends Symbiote {

  #collectionIndex = 0;

  init$ = {
    /** @type {Record<string, CloudImageDescriptor>} */
    images: {},
    folderTree: null,
    tasks: new Map(),

    getPreview: (/** @type {string} */ imgPath, /** @type {number} */ size) => {
      return getPreviewUrl(getLibraryConfig(this.#collectionIndex), this.$.images[imgPath].cdnId, size * window.devicePixelRatio);
    },
  };

  /**
   * @param {number} collectionIndex
   * @param {string} name - of the video
   * @param {string | undefined} coverPath - the current cover
   * @param {(imgPath: string, cdnId: string) => void} onChoose
   */
  async choose(collectionIndex, name, coverPath, onChoose) {
    let srcFolder = getSrcFolder(getLibraryConfig(collectionIndex));
    let images = await getCloudImagesData(collectionIndex);
    this.#collectionIndex = collectionIndex;
    this.$.images = images;
    this.$.folderTree = getFolderTree(images, srcFolder);
    this.ref.picker.choose(name, coverPath || srcFolder, (/** @type {string} */ imgPath) => onChoose(imgPath, images[imgPath].cdnId));
  }
}

CoverPicker.rootStyles = css`
cit-cover-picker {
  /* A child of the layout grid must not take a row there */
  display: contents;
}
`;

CoverPicker.template = html`
<cit-image-picker ref="picker"></cit-image-picker>
`;

CoverPicker.reg('cit-cover-picker');
