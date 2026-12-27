# Synchronization

CIT watches the image folder while it is running and checks it at each start. Files are compared by their content:

- A new image is uploaded. If the CDN already has the same content, this copy is used and nothing is uploaded.
- A changed image is uploaded as a new version, and its entry switches to the new CDN ID. The old copy stays on the CDN, because published pages can still use its URL. Rebuild the pages to show the new version.
- Select a changed image in the dashboard to see its old versions. An opened image can be compared with any of them. You can go back to an old version, this also replaces the local file, or delete the versions that no page uses.
- A file with the name of an existing image can be added in the dashboard too. CIT shows both pictures and asks whether to replace the image or to keep both. Description and tags of a replaced image stay.
- A file that was moved or renamed while CIT is running keeps its CDN image, description and tags. If it was moved while CIT was not running, the new path uses the same CDN image, and the old path stays in the collection until you delete it.
- An image without a local file stays in the collection. Use "Download" in the dashboard to get the file.
- An image that is missing on the CDN can be uploaded again from its local file, see "Check for problems" in the collection menu. Bunny.net gives it the same URL. Other CDNs give a new ID, so rebuild the pages.
- Deleting an image in the dashboard deletes all its versions. A CDN copy that another image uses stays.

## Sync data file

The file from `syncDataPath` belongs to git: it lets the whole team use the same collection without storing images in the repository. Its keys are image paths, sorted alphabetically, so changes in git stay small. Besides the CDN ID, size, description and tags, an image can have:

- `sha256` - hash of the uploaded file.
- `oldVersions` - previous CDN copies of a changed image.
- `edits` - settings of the image editor for a version that was made in it. `source` is the CDN ID of the original.

If somebody else uploaded a new version of an image and you still have the old file, CIT does not replace the new version. It names such images in the server log. "Check for problems" in the collection menu shows all of them and updates the files.
