import { VERSION } from 'immersive-media-spots/lib/version.js';
import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { getDataUrl } from '../iso/getWidgetCode.js';

const PUBLIC_URL = new ImsViewer().init$.urlTpl;

/** `ImsViewer` has the same rule: other characters could lead to the code of another package */
const MODULE_URL_VALUE = /^[\w.^~-]+$/;

/**
 * @param {string} [version]
 * @returns {string} other versions come from the CDN, so the widget looks the same as on the published page
 */
export function getWidgetUrlTemplate(version) {
  return version === VERSION ? `${window.location.origin}/assets/ims/{{imsType}}.js` : PUBLIC_URL;
}

/**
 * @param {string} name
 * @param {string} scriptUrl
 * @param {(page: Document) => HTMLElement} createContent
 * @returns {string} URL of the page
 */
function createPage(name, scriptUrl, createContent) {
  let page = document.implementation.createHTMLDocument(name);
  let style = page.createElement('style');
  style.textContent = 'body { margin: 0; font-family: sans-serif; } body > :not(script) { display: block; width: 100vw; height: 100vh; }';
  let script = page.createElement('script');
  script.type = 'module';
  script.src = scriptUrl;
  page.head.append(style, script);
  page.body.append(createContent(page));
  let url = URL.createObjectURL(new Blob([`<!DOCTYPE html>${page.documentElement.outerHTML}`], {
    type: 'text/html',
  }));
  return `${window.location.origin}/static/page.html#${url}`;
}

/**
 * @param {WidgetData} data
 * @returns {string}
 */
function getScriptUrl(data) {
  let values = {
    version: data.version || 'latest',
    imsType: data.imsType,
  };
  return Object.entries(values).reduce((url, [key, value]) => {
    if (!MODULE_URL_VALUE.test(value)) {
      throw new Error(`Wrong "${key}" in the widget: ${value}`);
    }
    return url.replace(`{{${key}}}`, value);
  }, getWidgetUrlTemplate(data.version));
}

/**
 * @param {WidgetData} data
 * @param {string} name
 * @returns {string} URL of a page that has only this widget, a widget with a wrong type or version throws an error
 */
export function getWidgetPage(data, name) {
  return createPage(name, getScriptUrl(data), (page) => {
    let widget = page.createElement(`ims-${data.imsType}`);
    widget.setAttribute('src-data', getDataUrl(data));
    return widget;
  });
}

/**
 * @param {Story} story
 * @param {Record<string, WidgetData>} widgets - by their hashes
 * @returns {string} URL of a page that has only this story
 */
export function getStoryPage(story, widgets) {
  return createPage(story.name, `${window.location.origin}/assets/story.js`, (page) => {
    let script = page.createElement('script');
    script.type = 'application/json';
    // The text must not close the element
    script.textContent = JSON.stringify({
      story,
      widgets,
    }).replaceAll('<', '\\u003c');
    return script;
  });
}
