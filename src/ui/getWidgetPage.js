import { VERSION } from 'immersive-media-spots/lib/version.js';
import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { getDataUrl } from '../iso/getWidgetCode.js';

const PUBLIC_URL = new ImsViewer().init$.urlTpl;

/**
 * @param {string} [version]
 * @returns {string} other versions come from the CDN, so the widget looks the same as on the published page
 */
export function getWidgetUrlTemplate(version) {
  return version === VERSION ? `${window.location.origin}/assets/ims/{{imsType}}.js` : PUBLIC_URL;
}

/**
 * @param {WidgetData} data
 * @param {string} name
 * @returns {string} URL of a page that has only this widget
 */
export function getWidgetPage(data, name) {
  let page = document.implementation.createHTMLDocument(name);
  let style = page.createElement('style');
  style.textContent = 'body { margin: 0; font-family: sans-serif; } body > :not(script) { display: block; width: 100vw; height: 100vh; }';
  let script = page.createElement('script');
  script.type = 'module';
  script.src = getWidgetUrlTemplate(data.version)
    .replace('{{version}}', data.version || 'latest')
    .replace('{{imsType}}', data.imsType);
  let widget = page.createElement(`ims-${data.imsType}`);
  widget.setAttribute('src-data', getDataUrl(data));
  page.head.append(style, script);
  page.body.append(widget);
  return URL.createObjectURL(new Blob([`<!DOCTYPE html>${page.documentElement.outerHTML}`], {
    type: 'text/html',
  }));
}

export default getWidgetPage;
