import { fillTpl } from '../../../iso/fillTpl.js';
import { getLibraryConfig } from '../../library.js';

/**
 * The opened video. Without a local file only the player of the service is shown, and these actions do nothing
 * @param {any} ui - `cit-ui`
 */
export function getPlayerState(ui) {
  /** @returns {import('../../VideoPlayer.js').VideoPlayer | null} */
  let getPlayer = () => ui.ref.videoViewer.player;

  return {
    /** @type {{ url: string, length: number } | null} The address is known when the file can be played */
    videoFile: null,
    /** Why the local file is not played */
    videoNote: '',
    videoTime: 0,
    isVideoPlaying: false,

    onVideoPlay: () => {
      getPlayer()?.toggle();
    },

    onVideoSeek: (/** @type {number} */ time) => {
      getPlayer()?.seek(time);
    },

    onVideoStep: (/** @type {number} */ direction, isSecond = false) => {
      if (isSecond) {
        getPlayer()?.skip(direction);
      } else {
        getPlayer()?.step(direction);
      }
    },

    onSoundToggle: () => {
      ui.$.isVideoMuted = !ui.$.isVideoMuted;
    },

    onVideoPageOpen: () => {
      let { images, selection, versionId, libraryId } = ui.$;
      window.open(fillTpl(getLibraryConfig(libraryId).pageUrlTemplate, {
        UID: versionId || images[selection[0]].cdnId,
      }), '_blank', 'noopener');
    },
  };
}

export default getPlayerState;
