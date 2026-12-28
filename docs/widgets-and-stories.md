# Widgets and stories

A widget is an interactive view of your images, such as a gallery or an object that turns. A story links several widgets with hotspots, so visitors go from one to another in the same place of the page.

Both are made with [Immersive Media Spots (IMS)](https://github.com/rnd-pro/immersive-media-spots) and are saved as JSON files in the folder from `imsDataFolder`. Keep this folder in Git.

## Create a widget

Select images in the Images tab and choose a type in "Create widget":

- Spinner - an object that turns, from the frames of a rotation, sorted by the numbers in their names
- Gallery - images one after another
- Difference - two images with a line to drag between them
- Panorama - a 360 degree view of a place

[Videos](./videos.md#videos-in-widgets-and-stories) have a button of their own in the Video tab. "New widget" in the IMS Widgets tab also makes audio players, 3D models and maps.

The widget opens in its editor. The right panel has its settings, and the JSON for the rest. "Save" makes a new widget and the old one stays, so published pages do not change.

To choose where a map opens, move and zoom it in the editor, and press "Use the current view". The center and the zoom are saved, so a smaller map on a page shows a smaller area around the same place.

## Create a story

Press "New story" in the IMS Stories tab, or select widgets and press "Create story". Each widget becomes a scene.

![A scene of a story: a pump that turns, with four hotspots and their timeline](./images/story.webp)

- Drag a scene from the left column onto the picture to make a hotspot that opens it. "Add Hotspot" in the left strip makes one that you set up in the right panel: it can also open a web page.
- The timeline under the picture shows at which images or seconds a hotspot is visible. Drag the ends of its line to change this.
- On a spinner, set the place of a hotspot in 3 or more images. CIT calculates the others, so the hotspot turns with the object. In panoramas, 3D models and maps a hotspot stays on its object.
- "Test run" shows the story as visitors see it.

"Map" shows all scenes and the hotspots between them. Drag a line from one scene to another to make a new hotspot. It waits in the middle of the picture until you move it to its place.

![The map of a story with seven scenes](./images/story-map.webp)

The status line names the problems of a story: scenes that nobody can open, deleted widgets, and hotspots without a place.

## Add them to a page

1. Add the script of IMS once to the page. The number is `version` in the JSON of the widget:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/immersive-media-spots@<VERSION>/viewer/+esm"></script>
```

2. Publish the widget folder with your site, together with its subfolders, and set its address in `imsUrlTemplate`, for example `https://example.com/ims/{HASH}.json`. Stories need this address. Without it, the code of a widget contains all its data.
3. Insert the code from "Copy embed code". It has the `ims-viewer` tag, which works for all types of widgets.

The code of a story stays the same when you change the story: publish the changed files, and all pages show it.

## Data as an image

"Data as an image" in the widget editor saves the settings of a widget as a picture, and "Publish" uploads it to your image CDN. This is for projects that keep all data of their widgets on the image CDN.
