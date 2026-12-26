import { ImsDiffData } from 'immersive-media-spots/wgt/diff/ImsDiffData.js';
import { ImsGalleryData } from 'immersive-media-spots/wgt/gallery/ImsGalleryData.js';
import { ImsPanoData } from 'immersive-media-spots/wgt/pano/ImsPanoData.js';
import { ImsSpinnerData } from 'immersive-media-spots/wgt/spinner/ImsSpinnerData.js';
import { ImsModelData } from 'immersive-media-spots/wgt/model/ImsModelData.js';
import { ImsVideoData } from 'immersive-media-spots/wgt/video/ImsVideoData.js';
import { ImsAudioData } from 'immersive-media-spots/wgt/audio/ImsAudioData.js';
import { ImsMapData } from 'immersive-media-spots/wgt/map/ImsMapData.js';
import { getVariantsNum } from './getVariantsNum.js';

const DATA_CLASSES = {
  diff: ImsDiffData,
  gallery: ImsGalleryData,
  pano: ImsPanoData,
  spinner: ImsSpinnerData,
  model: ImsModelData,
  video: ImsVideoData,
  audio: ImsAudioData,
  map: ImsMapData,
};

const MAX_VARIANT = 'max';

export const WIDGET_TYPES = Object.keys(DATA_CLASSES);

/**
 * @param {string} type
 * @param {Pick<CITConfig, 'imgUrlTemplate' | 'originalUrlTemplate' | 'variants'>} cfg
 * @param {string[]} cdnIds - images of the widget, not used by types without images
 * @returns {Record<string, any>} source data of an IMS widget
 */
export function createWidgetData(type, { imgUrlTemplate, originalUrlTemplate, variants }, cdnIds) {
  /** @type {Record<string, any>} */
  let data = new DATA_CLASSES[type]();
  if (Object.hasOwn(data, 'urlTemplate')) {
    data.urlTemplate = imgUrlTemplate;
  }
  if (Object.hasOwn(data, 'variants')) {
    data.variants = variants.filter((variant) => {
      return !Number.isNaN(parseFloat(variant));
    });
  }
  // Widgets have one URL template, so a name that needs `originalUrlTemplate` does not work in them
  let hasMaxVariant = variants.includes(MAX_VARIANT) && !originalUrlTemplate;
  if (Object.hasOwn(data, 'maxVariantName') && !hasMaxVariant) {
    data.maxVariantName = String(getVariantsNum(variants).at(-1) ?? variants.at(-1));
  }
  if (Object.hasOwn(data, 'cdnIdList')) {
    data.cdnIdList = [...cdnIds];
  }
  return data;
}

export default createWidgetData;
