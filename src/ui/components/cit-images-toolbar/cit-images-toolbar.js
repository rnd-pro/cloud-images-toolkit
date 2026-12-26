import Symbiote, { css } from '@symbiotejs/symbiote';
import { CFG, configs } from '../../../node/CFG.js';
import tpl from './tpl.js';

export class CitImagesToolbar extends Symbiote {

  init$ = {
    current: null,
    hasSelection: false,
    variantButtons: '',
  }
  
  constructor() {
    super();
    this.setAttribute('ui-ctx', 'images');
  }

  renderCallback() {
    this.sub('APP/collectionIndex', (index) => {
      let { variants } = configs[index] || CFG;
      this.$.variantButtons = variants.map((v) => `<button variant="${v}">${v}</button>`).join('');
    });
  }
}

CitImagesToolbar.rootStyles = css`
cit-images-toolbar {
  display: contents;
}
`;
CitImagesToolbar.template = tpl;
CitImagesToolbar.reg('cit-images-toolbar');