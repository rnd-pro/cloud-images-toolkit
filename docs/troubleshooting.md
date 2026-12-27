# Troubleshooting

## Config not found

CIT looks for `cit-config.json` in the current working directory. Make sure you're running the command from your project root. Run `cit init` to create one.

## API key errors

Ensure your API key file path in `cit-config.json` points to a valid file. The file format depends on your CDN connector, see [CDN Connectors](./connectors.md).

## Port conflicts

The dashboard uses one port. If `httpPort` from your config is already in use, set another one or remove it, and CIT will use any free port. The `wsPort` option of older versions is not used any more.

## Network access

The dashboard can delete images and change the config, so it is available only on your own computer (`127.0.0.1`). To run CIT in a container, set `"host": "0.0.0.0"` in the config and publish the port only for your computer, for example `-p 127.0.0.1:8081:8081`.

The dashboard itself does not load anything from other servers. The internet is needed only for the images of your CDN, for videos without a local file, for map tiles, and for the preview of widgets that were saved with another IMS version.

## Upload failures

CIT automatically retries failed uploads up to 3 times. When the CDN limits the number of requests, CIT waits as long as the CDN asks for. The status line of the dashboard shows the progress and the number of errors, press it to see the reasons, to repeat failed work or to delete files that can not be uploaded. The same reasons are in the server log. Check your API key and network connection if uploads consistently fail.

## Sync data file is damaged or has git conflicts

CIT shows the reason, and does not upload images or change the file until it is fixed. Resolve the conflicts or restore the file from git, then restart CIT.

## ImageKit images are not displayed

Images uploaded to ImageKit before version 1.4.0 were saved with an ID that does not work in image URLs. If you still have the local files, choose "Check for problems" in the collection menu, then "Upload again" for the images that are missing on the CDN. Delete the old copies in the ImageKit dashboard.
