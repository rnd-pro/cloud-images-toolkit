# Image editing

![An opened image with the sliders for light and color, and a line between the original and the result](./images/image-editing.webp)

Open an image and choose a tool in the left strip:

- "Crop and Rotate", or `C`: proportions, straighten, rotate and mirror.
- "Light and Color", or `L`: a histogram and sliders for light, color, sharpness and blur. "Auto" sets the light sliders for you, and you can change them after it. A double click on a slider returns it to zero.
- "Watermark", or `W`: a text, or an image of the collection, such as your logo in SVG or PNG. Drag it on the picture and resize it by its corners. It snaps to the margins and the middle, and there are buttons for 9 places. "Repeat over the picture" covers the whole picture with it.
- "Compare with the Original", or `O`: a line to drag between the original and the result. The sliders work at the same time.

How the result is saved:

- "Save" uploads the result as a new version in the format of the file, and the old version stays. A local file gets the same content.
- The settings are saved too. Choose a tool again to change them: CIT starts from the original, so the quality does not get worse with each change. "Reset" returns the settings of the opened tool. Without any edits, "Save" returns the original. If you delete the original version, the next edit starts from the saved picture.
- The size and the place of a watermark are a share of the picture, so it looks the same on images of any size. The browser remembers the last watermark of each collection: press "Text" or "Image" in the next image to get it again. If the logo changes later, the saved images keep the old one. To change the edits of an image, CIT needs its logo in the collection.
- "Save as new image" makes another image in the same folder, also in another format. The opened image does not change.
- JPG and PNG files can be saved in any browser. Safari can not save WEBP files, and most browsers can not save AVIF files: there the result can only be saved as a new image. SVG and GIF files can not be edited.
- An edited file has no camera data, such as the place of the photo.
- Light and color need WebGL. All current browsers have it, but it can be turned off.

To give several images the same edits:

- Press "Copy edits" in the right panel of an edited image, or `Cmd+C` (`Ctrl+C`). It also works in the editor, before the image is saved.
- Select other images of the collection and press "Paste to ... images", or `Cmd+V` (`Ctrl+V`). A window shows all results. Choose there what is pasted: crop and rotate, light and color, or the watermark. Nothing is uploaded before you press "Save".
- A pasted part replaces the same part of an image, its other edits stay. Each image starts from its original.
- Images of a format that the browser can not save are skipped, and the window names them. If an image is not saved, the window shows the reason and lets you try again.
- "Back to the originals" removes all edits of the selected images. The edited versions stay in the list of old versions.

Edited images have a small mark next to their names in the list.
