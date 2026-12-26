import Symbiote, { html, css } from '@symbiotejs/symbiote';

class ImgInfo extends Symbiote {

  init$ = {
    alt: '',
    preview: '',
    current: null,
  }

  initCallback() {
    this.sub('current', (val) => {
      if (!val) return;
      this.set$(val.localCtx.store, true);
    });
  }

  renderCallback() {
    this.onclick = async (e) => {
      if (e.target.tagName === 'INFO-ROW') {
        await navigator.clipboard.writeText(e.target.textContent);
        this.$['^message'] = `Value copied to clipboard.`;
      }
    }
  }
}

ImgInfo.rootStyles = css`
  cit-img-info {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
`;

ImgInfo.template = html`
  <info-row caption="CDN ID: " ${{textContent: 'cdnId'}}></info-row>
  <info-row caption="Local path: " ${{textContent: '_KEY_'}}></info-row>
  <info-row caption="Upload date: " ${{textContent: 'uploadDate'}}></info-row>
  <info-row caption="File name: " ${{textContent: 'imageName'}}></info-row>
  <info-row uppercase caption="Source image type: " ${{textContent: 'srcFormat'}}></info-row>
  <div controls grow>
    <info-row caption="Width: " ${{textContent: 'width'}}></info-row>
    <info-row caption="Height: " ${{textContent: 'height'}}></info-row>
    <info-row caption="Aspect ratio: " ${{textContent: 'aspectRatio'}}></info-row>
  </div>
`;

ImgInfo.reg('cit-img-info');



