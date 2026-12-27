# Update from CIT 1.x

Your collection, the config and published pages keep working. Update CIT, start it once, and look through this list.

## Before the update

- Commit the sync data file, so you can compare it after the first start.
- Agree with your team on a day. CIT 1.x adds images without hashes and in another order, so all members should update at the same time.

## What happens at the first start

- CIT converts the sync data file: it sorts the images by path and adds hashes for images with a local file. Other data does not change. The original file is saved next to it with the `.v1-backup` ending, delete it when you do not need it.
- A local file that has another size in pixels than the image in the collection is uploaded as a new version. The old copy stays on the CDN, so published pages do not change. If the size is the same, CIT takes the file as already uploaded.
- From then on, changed files are uploaded as new versions by themselves. CIT 1.x did not notice them. See [Synchronization](./synchronization.md).

## What you may have to change

- Config: `wsPort` is not used any more, remove it. All other fields work as before.
- Network: the dashboard is available only on your own computer. For a container, set `host`, see [Network access](./troubleshooting.md#network-access).
- Scripts that import files of CIT, such as `cloud-images-toolkit/src/node/FolderSync.js`: these files are private now. Use `cit sync` to upload images and `cit check` to find problems, see [Command line](./command-line.md).
- Scripts that read data from the running dashboard: use `/sync-data/0.json` for the images of the first collection, and `/ims-data/0.json` for its widgets. `/ims-data.json` and other addresses with `.json` do not work any more.
- Projects that import JSDA-Kit without having it in their own `package.json`: install `jsda-kit`, because CIT does not bring it along any more.
- ImageKit: images uploaded with an old version can have an ID that does not work, see [ImageKit images are not displayed](./troubleshooting.md#imagekit-images-are-not-displayed).

The [changelog](../CHANGELOG.md) has the full list of changes.
