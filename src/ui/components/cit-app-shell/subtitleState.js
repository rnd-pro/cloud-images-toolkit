import { isVideoId } from '../../../iso/collectionId.js';
import { parseSubtitles } from '../../../iso/parseSubtitles.js';
import { getSubtitlePath, parseSubtitlePath } from '../../../iso/subtitleFiles.js';
import { getSubtitlesQuestion } from '../../deleteQuestions.js';
import { getLocalUrl } from '../../getLocalUrl.js';
import { getLibraryConfig } from '../../library.js';
import { requestFile, uploadFiles } from '../../uploadFiles.js';
import { getOtherServiceName } from '../../videoMove.js';
import { WsClient } from '../../WsClient.js';

/**
 * Subtitles of the selected video, and the ones that the opened video shows
 * @param {any} ui - `cit-ui`
 */
export function getSubtitleState(ui) {
  /**
   * @param {WsCmdType} cmd
   * @param {object} [params]
   */
  let send = (cmd, params) => WsClient.request(cmd, {
    collectionIndex: ui.$.libraryId,
    imgPath: ui.$.selection[0],
    ...params,
  }).catch((error) => {
    ui.$.message = `🔴 ${error.message}`;
  });

  return {
    /** @type {import('../../../iso/parseSubtitles.js').SubtitleCue[]} */
    subtitleCues: [],
    /** The text for the visible frame */
    subtitleText: '',
    /** Empty if the opened video has no subtitles on this computer, or they are turned off */
    shownLanguage: '',
    canShowSubtitles: false,

    onSubtitlesToggle: () => {
      ui.$.areSubtitlesShown = !ui.$.areSubtitlesShown;
    },

    onSubtitleSeek: (/** @type {number} */ time) => {
      ui.ref.videoViewer.player?.seekFrame(time);
    },

    onSubtitlesChoose: (/** @type {string} */ language) => {
      ui.$.areSubtitlesShown = ui.$.shownLanguage !== language;
      ui.$.subtitleLanguage = language;
    },

    /** The language comes from the name of the file, or the user chooses it */
    onSubtitlesAdd: (/** @type {File} */ file) => {
      let [language = ''] = Intl.getCanonicalLocales(parseSubtitlePath(file.name)?.language || []);
      if (!language || ui.$.images[ui.$.selection[0]].subtitles[language]) {
        ui.ref.addSubtitles.open(file, language);
      } else {
        ui.$.onSubtitlesSave(file, language);
      }
    },

    onSubtitlesSave: async (/** @type {File} */ file, /** @type {string} */ language) => {
      let { selection: [imgPath], images, libraryId } = ui.$;
      let isReplacing = Boolean(images[imgPath].subtitles[language]);
      if (!parseSubtitles(await file.text()).length) {
        ui.$.message = `🔴 ${file.name} has no texts with times.`;
        return;
      }
      let [error] = await uploadFiles([
        {
          imgPath: getSubtitlePath(imgPath, language, file.name.split('.').pop().toLowerCase()),
          file,
        },
      ], libraryId, isReplacing);
      if (error) {
        ui.$.message = `🔴 The subtitles are not saved. ${error}`;
      }
    },

    onSubtitlesRetry: () => send('RETRY_SUBTITLES'),

    onSubtitlesDelete: async (/** @type {string} */ language) => {
      let { selection: [imgPath], images } = ui.$;
      let { path, state, error } = images[imgPath].subtitles[language];
      let isAgreed = await ui.$.ask(getSubtitlesQuestion({
        name: path.split('/').pop(),
        // Without a state the service has got the file, but it can refuse it
        state: error && !state ? 'waiting' : state,
        serviceName: ui.$.serviceName,
        otherService: getOtherServiceName(getLibraryConfig(ui.$.libraryId), images[imgPath].cdnId),
      }));
      if (isAgreed) {
        send('REMOVE_SUBTITLES', {
          imgPath,
          language,
        });
      }
    },
  };
}

/**
 * Loads the subtitles of the opened video and shows them at their times
 * @param {any} ui - `cit-ui`
 */
export function followSubtitles(ui) {
  let shownUrl = '';

  let updateCues = async () => {
    let { openedId, libraryId, images, videoFile, areSubtitlesShown, subtitleLanguage } = ui.$;
    /** @type {Record<string, VideoSubtitleInfo>} */
    let subtitles = isVideoId(libraryId) && videoFile && images[openedId]?.subtitles || {};
    let languages = Object.keys(subtitles).filter((language) => subtitles[language].sha256);
    let language = languages.includes(subtitleLanguage) ? subtitleLanguage : languages[0] || '';
    ui.set$({
      canShowSubtitles: languages.length > 0,
      shownLanguage: areSubtitlesShown ? language : '',
    });
    let { path, sha256 } = subtitles[ui.$.shownLanguage] || {};
    let url = path ? getLocalUrl(libraryId, path, {
      // A changed file has the same path
      file: sha256,
    }) : '';
    if (url === shownUrl) {
      return;
    }
    shownUrl = url;
    let content = '';
    try {
      content = url && await (await requestFile(url)).text();
    } catch (error) {
      ui.$.message = `🔴 The subtitles are not shown: ${error.message}`;
    }
    if (url === shownUrl) {
      ui.$.subtitleCues = parseSubtitles(content);
    }
  };

  let updateText = () => {
    let { subtitleCues, videoTime } = ui.$;
    ui.set$({
      subtitleText: subtitleCues.filter(({ start, end }) => start <= videoTime && videoTime < end).map(({ text }) => text).join('\n'),
    });
  };

  ['openedId', 'images', 'videoFile', 'areSubtitlesShown', 'subtitleLanguage'].forEach((name) => {
    ui.sub(name, updateCues, false);
  });
  ['subtitleCues', 'videoTime'].forEach((name) => {
    ui.sub(name, updateText, false);
  });
}
