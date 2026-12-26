import { createStoryViewer } from './storyViewer.js';

/** The page of a story that is opened in its own tab, see `getStoryPage()` */
let { story, widgets } = JSON.parse(document.querySelector('script[type="application/json"]').textContent);

document.body.append(createStoryViewer(story, widgets));
