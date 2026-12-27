# AI tools

![The AI Tools tab with the results of two requests](./images/ai-tools.webp)

The AI Tools tab makes new images from a text and from images of your collection. The services are Google Gemini (`gemini`) and OpenAI (`openai`), you can use one or both:

```json
{
  "ai": {
    "service": "gemini"
  }
}
```

- `service` - the main one. It suggests descriptions and works for AI agents. In the AI Tools tab you can choose another one for each request, if both have a key
- `folder` - where the new images and their prompts are kept, default: `./cit-ai/`. It can not be inside an image folder, because CIT uploads everything from there
- `language` - of the suggested descriptions and tags, such as `German`. Default: English
- `allowAgents` - AI agents can make images too, see [What an agent can do](./ai-agents.md#what-an-agent-can-do). Default: `false`
- `agentImagesPerDay` - limit for AI agents, default: 20. Your own requests in the dashboard are not counted
- `gemini`, `openai` - settings of the services. All of them have defaults:

```json
{
  "ai": {
    "service": "gemini",
    "openai": {
      "apiKeyPath": "./CIT_OPENAI_KEY",
      "model": "gpt-image-2.6-sunburst",
      "textModel": "gpt-6-luna"
    }
  }
}
```

- `apiKeyPath` - default: `./CIT_GEMINI_KEY` or `./CIT_OPENAI_KEY`. Or use `apiKeyEnv`, the name of an environment variable
- `model` - for images, default: `gemini-nano-banana-3` or `gpt-image-2.6-sunburst`
- `textModel` - for descriptions and tags, default: `gemini-3.1-flash-lite` or `gpt-6-luna`

## Set up

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey) or on the [OpenAI platform](https://platform.openai.com/api-keys). Both need billing. OpenAI can also ask you to verify your organization before it makes images.
2. Run `cit init`. It adds the key files and the folder to `.gitignore`, also for a config that you already have.
3. Save the key as `CIT_GEMINI_KEY` or `CIT_OPENAI_KEY` in the project folder.

Everybody who has the key can use it at your expense. It stays on the server of CIT, the dashboard and AI agents do not get it.

## Make images

- Write what the picture should show, and choose the format, the size and the number of images, up to 4. "+" adds images as references, up to 14 for Google and 16 for OpenAI. OpenAI also has a quality, which changes the price. The price next to "Generate" is an estimate, the service charges for each image. OpenAI publishes no prices for 2K and 4K.
- Without a format, OpenAI makes the picture in the format of the first reference, or a square one.
- The results stay on your computer with their prompts until you delete them. "Save to collection" copies an image to the image folder, and only then it is uploaded to your CDN.
- "Change with AI" in the right panel of the Images tab opens AI Tools with the selected images as references. The originals stay. The result can be saved as a new image, or as a new version of the original: the old picture stays in the list of old versions, and published pages show it until you update their links.
- "Use again" at a request puts its prompt, references and settings back into the right panel. The search finds old prompts.
- "Suggest" in the block "Description and tags" writes a description and tags for the selected image. You can edit them, and they are saved only with "Save". For several images a window shows all suggestions, and you choose which ones are saved. Tags that your collection already has are preferred, new ones are marked with +.
- "Stop" ends the waiting, but the service can still charge for images that it has started.
- The prompt and the references are sent to the chosen service. For suggestions the main service gets the image and the tags of the collection. CIT asks Google not to store the requests, and OpenAI for all requests except new images without references, where it has no such option.
- Google puts an invisible SynthID watermark into all images.
