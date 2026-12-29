# Videos

A collection can have videos too, on [YouTube](#videos-on-youtube), [Bunny Stream](#videos-on-bunny-stream), [Cloudflare Stream](#videos-on-cloudflare-stream) or [any other service](#your-own-video-service). They have their own folder and their own data file, images do not change. Choose the service in "Settings", "Video", or add the `video` part to the config of the collection.

- YouTube is free. Pages show its player, and you choose who can see a video: only you, people with the link, or everybody.
- Bunny Stream is paid by storage and traffic. Pages play the videos without a player of another site, so hotspots can be in front of them. Everybody with the address of a video can watch it.
- Cloudflare Stream is paid by stored and watched minutes. It works like Bunny Stream, and a video can also be private. Pages show videos with subtitles in its own player.

A collection uses one video service. You can choose another one later and [move the videos](#move-to-another-video-service).

## Videos on YouTube

```json
{
  "video": {
    "service": "youtube",
    "srcFolder": "./cit-videos/",
    "syncDataPath": "./cit-video-data.json",
    "apiKeyPath": "./CIT_YOUTUBE_KEY"
  }
}
```

Only `service` is required, the other values are the defaults.

CIT uploads videos through your own project in Google Cloud, so your files and your sign-in go only to Google:

1. Create a project in the [Google Cloud console](https://console.cloud.google.com/) and enable "YouTube Data API v3" in its API library.
2. Set up the consent screen for external users, and add your Google account to the test users.
3. Create an OAuth client of the type "Desktop app". Download its JSON file and save it as `CIT_YOUTUBE_KEY` in the project folder.
4. Open the Video tab of the dashboard, press "Connect YouTube" and choose the account of the channel. Do it in a browser on the computer where CIT runs.

After the sign-in CIT adds it to the same file. Everybody who has this file can manage your channel, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`, also for a config that you already have.

- While the project in Google Cloud is in the "Testing" state, the sign-in ends after 7 days, and you connect the channel again. Publish the app there to keep it longer. Google shows a warning about an unverified app then, because only you know this project.
- To upload from a CI server, set the name of an environment variable in `apiKeyEnv` of the `video` part. Its value is the text of the file after the sign-in.
- YouTube allows 100 uploads a day for a project, about 20 subtitle files a day, and videos over 15 minutes only from a verified account. Whether videos are made for kids comes from the settings of your channel.

## Videos on Bunny Stream

```json
{
  "video": {
    "service": "bunny",
    "libraryId": "<LIBRARY_ID>",
    "host": "<YOUR_ZONE>.b-cdn.net"
  }
}
```

The other fields are the same as for YouTube, the default key file is `./CIT_BUNNY_STREAM_KEY`.

1. Create a video library on [bunny.net](https://bunny.net/), in the section "Stream".
2. Switch on "MP4 Fallback" in the encoding settings of the library. Only videos that are uploaded after that get a file for the usual video tag.
3. Copy the library ID and the CDN hostname from the API page of the library to the settings of CIT.
4. Save the API key from the same page as `CIT_BUNNY_STREAM_KEY` in the project folder. This is the key of the library, not of your account.

Everybody who has the key can change and delete the videos of the library, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`. On a CI server, take the key from an environment variable with `apiKeyEnv` of the `video` part.

- There are no private videos. Everybody with the address can watch a video, so do not put files into the folder that nobody should see.
- "Copy embed code" gives the usual `<video>` tag with the cover and the subtitles. Its file is an MP4 with a height of up to 720 pixels. Widgets use the stream with all sizes of the video.
- Without "MP4 Fallback" the code has the player of Bunny Stream instead, and the right panel tells you about it.

## Videos on Cloudflare Stream

```json
{
  "video": {
    "service": "cloudflare",
    "accountId": "<ACCOUNT_ID>",
    "customerSubdomain": "customer-<CODE>.cloudflarestream.com"
  }
}
```

The other fields are the same as for YouTube, the default key file is `./CIT_CLOUDFLARE_STREAM_KEY`.

1. Enable [Stream](https://www.cloudflare.com/products/cloudflare-stream/) in the Cloudflare dashboard.
2. Copy the account ID and the customer subdomain from the Stream page to the settings of CIT.
3. Create an API token with the permission "Stream: Edit" for this account, and save it as `CIT_CLOUDFLARE_STREAM_KEY` in the project folder. A token that has the permission for Cloudflare Images too can be used for both, saved in both files.

Everybody who has the token can change and delete the videos of the account, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`. On a CI server, take the token from an environment variable with `apiKeyEnv` of the `video` part.

- New videos are unlisted. Nobody can watch a private video, pages show an error instead of it. The dashboard plays it from the local file, and has a picture of it only if the video has its own cover.
- "Copy embed code" gives the usual `<video>` tag with an MP4 file. CIT asks Cloudflare to make this file after the processing. Widgets use the stream with all sizes of the video.
- Cloudflare gives subtitles only in the stream and in its own player, so the code of a video with subtitles has this player. The right panel tells you about it.
- A frame becomes the cover of the player too. Cloudflare takes no images, so another image is the cover only in widgets and in the code for your pages.
- CIT does not change the list of allowed sites of a video. If you set one in the Cloudflare dashboard, add the address of the CIT dashboard to watch videos without a local file.

## Your own video service

For any other service or storage, choose "Own module" in "Settings", "Video", or set `service` to the path of a JavaScript module, relative to the project folder:

```json
{
  "video": {
    "service": "./my-video.js",
    "zone": "files.example.com"
  }
}
```

The module needs a name and three methods. This one keeps the files in a storage, and pages play them with the usual `<video>` tag:

```js
import crypto from 'crypto';
import fs from 'fs';

const API_URL = 'https://storage.example.com';

let getHeaders = ({ apiKey }) => ({
  'Authorization': `Bearer ${apiKey}`,
});

export default {
  name: 'My storage',

  async upload({ filePath }, cfg, request) {
    let cdnId = crypto.randomUUID();
    await request(`${API_URL}/${cdnId}.mp4`, {
      method: 'PUT',
      headers: getHeaders(cfg),
      body: await fs.openAsBlob(filePath),
    });
    return {
      cdnId,
    };
  },

  async getInfo(cdnIds, cfg, request) {
    let infos = {};
    for (let cdnId of cdnIds) {
      let fileUrl = `https://${cfg.video.zone}/${cdnId}.mp4`;
      let { ok } = await request(fileUrl, {
        method: 'HEAD',
      }, [404]);
      if (ok) {
        infos[cdnId] = {
          fileUrl,
        };
      }
    }
    return infos;
  },

  async remove({ cdnId }, cfg, request) {
    await request(`${API_URL}/${cdnId}.mp4`, {
      method: 'DELETE',
      headers: getHeaders(cfg),
    }, [404]);
  },
};
```

- `name` is saved with each video. Do not change it later, otherwise CIT takes the videos for the ones of another service.
- `cfg.video` has all values of the `video` part, also your own ones, such as `zone`. `cfg.apiKey` is the text of the key file, default: `./CIT_VIDEO_KEY`, or of the variable in `apiKeyEnv`. It is empty without a key.
- `request` works like `fetch`, but throws an error when the service refuses the request, and waits when it limits the number of requests. The last argument is a list of statuses that are not errors.
- `upload` also gets `fileSize`, `sha256`, `title`, `alt`, `tags`, `visibility`, `oldId` and `onProgress(share)` with a share from 0 to 1. After an error CIT tries again. Set `isFinal` of the error to `true` if that is useless.
- `getInfo` returns data by the IDs, without the videos that the service does not have. All fields are optional: `state` (`processing`, `ready` or `failed`, default: `ready`), `progress`, `error`, `duration` in seconds, `width`, `height`, `posterUrl` for the picture and `fileUrl` for an MP4 file. CIT asks again until no video is `processing`.

Everything else is optional:

- `applyDefaults(cfg)` sets the addresses of a service with its own player. `{UID}` is the ID of the video: `cfg.playerUrlTemplate` for the player in the embed code, `cfg.pageUrlTemplate` for the link, `cfg.previewUrlTemplate` for the picture, `cfg.subtitlesUrlTemplate` with `{UID}` and `{LANGUAGE}`, and `cfg.widgetFields` for IMS widgets, such as `{ hlsSrc: 'https://example.com/{UID}/playlist.m3u8' }`. Without `widgetFields` the widgets play the MP4 file.
- `setVisibility(cdnId, visibility, cfg, request)` lets you choose who can see a video. `visibilities` is the list of the choices, default: `['private', 'unlisted']`. `getInfo` then returns `visibility` too. Nobody can watch a private video on your pages. Without this method all videos are unlisted.
- `setCover(cdnId, { readImage, time, duration }, cfg, request)` sends a cover, `await readImage()` gives its bytes. Without it the cover is shown only in widgets and in the usual `<video>` tag.
- `setSubtitles(cdnId, { language, label, content, trackId }, cfg, request)` sends subtitles and can return their ID. `removeSubtitles(trackId, cfg, request)` is needed with it. Without them the service gets no subtitles.
- `getAccount(cfg, request)` returns `{ name }` for the right panel, or `{ isConnected: false, error }` with the reason why the service can not be used.

The module runs with your rights, like any other code of your project. Use only modules that you trust. Restart CIT after a change in the module.

## How videos are uploaded

- A new file in the video folder is uploaded at once. Its title is the name of the file. On YouTube and Cloudflare Stream it is an unlisted video: only people with the link and visitors of your pages can see it. "Who can see it" in the right panel makes it private, on YouTube also public.
- Videos are uploaded one after another. After a lost connection CIT goes on from the same place.
- The service processes a new video, on YouTube for minutes or hours. The dashboard shows it, and the length and the cover appear at the end.
- The services can not replace a video. If you change a file, CIT only marks it. "Upload as new video" in the right panel uploads it with a new link, the old video stays until you delete it.
- YouTube also gets the description and the tags that a video has at the time of the upload. Later changes stay in CIT.
- CIT does not download videos, so keep your own copy of the files.
- "Copy embed code" gives the player for your page, "Copy link" the address of the video on the service.

## Watch a video and choose its cover

![An opened video with its subtitles and the line with frames](./images/video.webp)

A double click opens a video. Its local file is played, so it also works before the end of the processing, for private videos and without the internet.

- Click or drag along the line with frames to see any moment. The left and right arrow keys show the previous and the next frame, with Shift they go one second. Space plays and pauses, M switches the sound.
- "Use this frame" makes the visible frame the cover, "Image..." takes an image of the collection. The frame is saved to the folder `covers` of the image folder and is uploaded to your image CDN like other images.
- The video service gets the cover at once, or after the processing if it does not take it before. A new version of the video keeps the cover.
- YouTube takes own covers only from verified accounts, verify yours at [youtube.com/verify](https://www.youtube.com/verify). The right panel shows the reason if a cover is refused, and "Try again" sends it once more.
- Without a local file, the MP4 file of Bunny Stream or Cloudflare Stream is played in the same way. If there is no such file, and always for YouTube, the player of the service is shown, without single frames and zoom. Private videos can be watched only on YouTube then, and not at all on Cloudflare Stream.

## Videos in widgets and stories

"Video" under "Create widget" in the right panel makes an IMS video widget. Visitors see the cover with a round button, and the video starts after a click.

- Before the click the page loads nothing from YouTube if the video has its own cover. Without one, the widget shows the picture that YouTube has made.
- YouTube does not allow anything in front of its player. In a story, the hotspots of such a scene are on the cover, and the buttons of the story are in a bar above the opened player. When the video ends, the cover comes back.
- With Bunny Stream and Cloudflare Stream the hotspots can appear at any second of the video.
- Safari can ask for a second click in the player of YouTube.
- Private videos do not play on your pages. The player of YouTube also shows an error if your site sends the header `Referrer-Policy: no-referrer`.
- For a YouTube video that is not in the collection, choose "New widget", "Video" in the IMS Widgets tab and paste its link.

## Move to another video service

Choose the other service in the settings and connect it. The Video tab then tells how many videos are still on the old one, and "Move" uploads their local files to the new one. The right panel moves only the selected videos.

- Descriptions, tags, covers and subtitles stay. A changed file is uploaded with its changes.
- Nothing is deleted on the old service. The old video is in "Versions" with a link, and can be removed from this list.
- A video without a local file can not be moved. It has the name of its service on the tile, and you can still play it, get its code, and edit the description and tags. It gets no new covers and subtitles.
- After the move the dashboard names the widgets that still play the old videos and can update their files, also in stories. On YouTube, hotspots with times go to the cover.
- Your pages show the old videos until you replace the code with the new one.
- Private videos of YouTube can be watched by everybody with the address on Bunny Stream. The dashboard warns you before the move. On Cloudflare Stream they stay private, and public videos become unlisted.
- If you replace your own module with another service, CIT does not know the addresses of the old videos any more. A saved MP4 file still works, a player does not.
- For another channel, library or account of the same service, choose another data file.

## Subtitles

Subtitles are files next to the video, with the same name and the language: `pump-tour.en.vtt` for `pump-tour.mp4`. CIT takes WebVTT (`.vtt`) and SubRip (`.srt`) files, one for each language.

- Put a file into the folder, drop it into the Video tab, or press "Add subtitles" in the right panel. If the name does not tell the language, CIT asks for it.
- The video service gets a new file at once, or after the processing of its video. A changed file goes there by itself when it has not changed for one minute, `cit sync` sends it without waiting. The link of the video stays the same.
- An opened video shows the text over the picture, and blue marks under the frames. A click on a mark goes to its moment, a click on a language shows it, C switches the subtitles on and off. To correct a text, change the file in your editor.
- The trash button deletes the subtitles of a language from the video service and from the disk.
- Subtitles that you have made on YouTube are never replaced. Delete them in YouTube Studio first if you want to use a file for the same language. On the other services your file replaces the subtitles of the same language.
- The usual video tag and the widgets of Bunny Stream name the subtitle files. After a new language, get the code again or save the widget again. On Cloudflare Stream this is needed only after the first subtitles of a video.

The video folder is not in git, also the subtitles in it. To keep only them in git, replace its line in `.gitignore`:

```
cit-videos/**
!cit-videos/**/
!cit-videos/**/*.vtt
!cit-videos/**/*.srt
```

## Lost videos

A video can be deleted on the website of its service, or by the service. "Check for problems" in the collection menu of the Video tab finds such videos, and `cit check` too:

- "Upload again" uploads the local file. The description, tags, cover, subtitles and the choice who can see it stay, but the video gets a new link, so get the code for your pages again.
- Without a local file, the video can only be removed from the collection.
- Private videos of another YouTube channel look the same, because YouTube does not show them. Check the connected channel first.

The same list shows changed video files, so you can upload them as new videos together.
