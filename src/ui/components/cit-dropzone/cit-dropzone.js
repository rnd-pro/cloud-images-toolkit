import Symbiote, { css } from '@symbiotejs/symbiote';

export class CitDropzone extends Symbiote {

  renderCallback() {
    this.ondragover = (e) => {
      e.preventDefault();
      this.setAttribute('drag-over', '');
    };

    this.ondragleave = (e) => {
      e.preventDefault();
      this.removeAttribute('drag-over');
    };

    this.ondrop = (e) => {
      e.preventDefault();
      this.removeAttribute('drag-over');
      this.$['^onFilesDrop'](e.dataTransfer);
    };

    // A browser opens a file that is dropped outside, and the page is lost
    ['dragover', 'drop'].forEach((name) => {
      window.addEventListener(name, (/** @type {DragEvent} */ e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
        }
      });
    });
  }
}

CitDropzone.rootStyles = css`
cit-dropzone {
  flex: 1;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;

  > * {
    grid-area: 1 / 1;
  }

  &[drag-over] {
    opacity: .7;
    background: rgba(0, 255, 255, .1);
    outline: 2px dashed var(--color-accent);
    outline-offset: -10px;
  }
}
`;

CitDropzone.reg('cit-dropzone');
