import { VIDEO_SERVICES } from '../../iso/videoServices.js';
import { readKey } from '../readKey.js';
import { loadModule } from './loadModule.js';

const REQUIRED_METHODS = [
  'upload',
  'getInfo',
  'remove',
];

/** @type {VideoVisibility[]} */
const VISIBILITIES = [
  'private',
  'unlisted',
];

/**
 * The name is saved in the data of the videos, so it can not be the one of a built-in service
 * @param {VideoModule} module
 * @param {string} modulePath
 */
function checkModule({ name, setSubtitles, removeSubtitles }, modulePath) {
  if (!name || typeof name !== 'string') {
    throw new Error(`The video module ${modulePath} has no "name"`);
  }
  if (Object.entries(VIDEO_SERVICES).some(([type, service]) => [type, service.name].includes(name))) {
    throw new Error(`The video module ${modulePath} has the name of a built-in service: ${name}`);
  }
  if (Boolean(setSubtitles) !== Boolean(removeSubtitles)) {
    throw new Error(`The video module ${modulePath} needs both "setSubtitles" and "removeSubtitles", or none of them`);
  }
}

/**
 * Fills everything that a module of the user can leave out
 * @param {VideoModule} module
 * @returns {{ connector: VideoConnector, service: import('../../iso/videoServices.js').VideoService }}
 */
function createCustomVideo(module) {
  let { name } = module;
  let visibilities = module.setVisibility ? module.visibilities || VISIBILITIES : [];
  /** The key can be changed while CIT is running
   * @param {CITConfig} cfg */
  let withKey = (cfg) => ({
    ...cfg,
    apiKey: readKey(cfg) || '',
  });
  return {
    service: {
      name,
      apiKeyPath: '',
      hasSignIn: false,
      visibilities,
      isPrivateClosed: true,
      hasCoverUpload: Boolean(module.setCover),
      hasFiles: false,
    },
    connector: {
      name,

      applyDefaults: (cfg) => module.applyDefaults?.(cfg),

      async getAccount(cfg, request) {
        return {
          isConnected: true,
          ...await module.getAccount?.(withKey(cfg), request),
          canSignIn: false,
        };
      },

      async upload(video, cfg, request) {
        let result = await module.upload(video, withKey(cfg), request);
        if (!result?.cdnId) {
          throw Object.assign(new Error(`${name} has not returned the ID of the video ("cdnId")`), {
            isFinal: true,
          });
        }
        return result;
      },

      async getInfo(cdnIds, cfg, request, isFull) {
        let infos = await module.getInfo(cdnIds, withKey(cfg), request, isFull);
        return Object.fromEntries(Object.entries(infos).filter(([, info]) => info).map(([cdnId, info]) => [cdnId, {
          ...info,
          state: info.state || 'ready',
          ...(!visibilities.length && {
            visibility: /** @type {VideoVisibility} */ ('unlisted'),
          }),
        }]));
      },

      setVisibility: async (cdnId, visibility, cfg, request) => module.setVisibility(cdnId, visibility, withKey(cfg), request),

      // Without it pages and widgets still show the cover
      setCover: async (cdnId, cover, cfg, request) => module.setCover?.(cdnId, cover, withKey(cfg), request),

      async setSubtitles(cdnId, subtitles, cfg, request) {
        if (!module.setSubtitles) {
          throw Object.assign(new Error(`${name} takes no subtitles`), {
            isFinal: true,
            isRefused: true,
          });
        }
        return await module.setSubtitles(cdnId, subtitles, withKey(cfg), request) || `${cdnId}/${subtitles.language}`;
      },

      removeSubtitles: async (trackId, cfg, request) => module.removeSubtitles?.(trackId, withKey(cfg), request),

      remove: (video, cfg, request) => module.remove(video, withKey(cfg), request),
    },
  };
}

/** @param {string} modulePath */
export async function loadVideoModule(modulePath) {
  let module = await loadModule(modulePath, 'video module', REQUIRED_METHODS);
  checkModule(module, modulePath);
  return createCustomVideo(module);
}

export default loadVideoModule;
