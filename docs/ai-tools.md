# AI tools

![The AI Tools tab with the results of two requests](./images/ai-tools.webp)

The AI Tools tab makes new images from a text and from images of your collection. It works with Google Gemini (`gemini`), OpenAI (`openai`) and [any other AI API](#custom-ai-api) (`custom`), such as OpenRouter or a program on your computer. A collection can use several of them:

```json
{
  "ai": {
    "service": "gemini"
  }
}
```

- `service` - the main one. It suggests descriptions and works for AI agents. In the AI Tools tab you can choose another one for each request, if it is ready to use
- `folder` - where the new images and their prompts are kept, default: `./cit-ai/`. It can not be inside an image folder, because CIT uploads everything from there
- `language` - of the suggested descriptions and tags, such as `German`. Default: English
- `allowAgents` - AI agents can make images too, see [AI pictures](./mcp.md#ai-pictures). Default: `false`
- `agentImagesPerDay` - limit for AI agents, default: 20. Your own requests in the dashboard are not counted
- `gemini`, `openai`, `custom` - settings of the services. Gemini and OpenAI have defaults for all of them:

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

## Custom AI API

Many services and local programs have taken over the API of OpenAI. For them write the address with its version, and the exact names of the models. An example for [OpenRouter](https://openrouter.ai), which gives access to models of many companies with one key:

```json
{
  "ai": {
    "service": "custom",
    "custom": {
      "apiUrl": "https://openrouter.ai/api/v1",
      "model": "<IMAGE_MODEL>",
      "textModel": "<TEXT_MODEL>"
    }
  }
}
```

- `apiUrl` - CIT adds `/images/generations`, `/images/edits` for references, and `/chat/completions` for descriptions. OpenRouter gets references and sizes in its own form
- `model` - for images. Copy the name from the [model list](https://openrouter.ai/models) of OpenRouter, it has the company in it, such as `company/model`
- `textModel` - for descriptions and tags. It has to understand images and answer with a JSON schema. Without it only images can be made
- `apiKeyPath` - default: `./CIT_AI_KEY`. An API on `localhost` can work without a key. If a server in your network needs no key, write any text to the file

Models take different sizes, formats and qualities. "Auto" sends nothing, and the model chooses. If a model does not take a value, the request fails with the explanation of the service. The dashboard does not know the prices.

### Your own module

For an API that works in another way, set the path of a JavaScript module, relative to the project folder:

```json
{
  "ai": {
    "service": "custom",
    "custom": {
      "module": "./my-ai.js"
    }
  }
}
```

```js
const API_URL = 'https://api.example.com';

export default {
  name: 'My AI',

  // Optional: what the user can choose, the first size is the default
  sizes: ['1024', '2048'],
  aspectRatios: ['1:1', '16:9'],
  qualities: {
    draft: 'Draft',
    best: 'Best',
  },
  maxReferences: 1,

  async createImage({ prompt, references, aspectRatio, size, quality, isTransparent }, { apiKey }, { request, signal }) {
    let response = await request(`${API_URL}/images`, {
      method: 'POST',
      signal,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        size,
      }),
    });
    return new Uint8Array(await response.arrayBuffer());
  },

  // Optional: for descriptions and tags
  async readPicture({ prompt, picture, schema }, { apiKey }, { request }) {
    let response = await request(`${API_URL}/describe`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
      },
      body: picture.bytes,
    });
    let { text, tags } = await response.json();
    return {
      description: text,
      tags,
    };
  },
};
```

- `createImage` returns the bytes of one JPEG, PNG or WEBP file. For several images CIT calls it several times. `references` and `picture` have `bytes` and `mimeType`.
- `readPicture` returns an object that fits `schema`, a JSON schema with `description` and `tags`.
- The second argument has all values of `ai.custom` and the text of the key. The key can be missing if the API needs none.
- `request` works like `fetch`, but throws an error when the service refuses the request, and waits when it limits the number of requests. `signal` stops the request when the user clicks "Stop".
- The module runs with your rights, like any other code of your project. Use only modules that you trust.
- Restart CIT after a change in the module.

## Set up

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey) or on the [OpenAI platform](https://platform.openai.com/api-keys). Both need billing. For a custom API create a key in its own dashboard. OpenAI can also ask you to verify your organization before it makes images.
2. Run `cit init`. It adds the key files and the folder to `.gitignore`, also for a config that you already have.
3. Save the key as `CIT_GEMINI_KEY`, `CIT_OPENAI_KEY` or `CIT_AI_KEY` in the project folder.

Everybody who has the key can use it at your expense. It stays on the server of CIT, the dashboard and AI agents do not get it.

## Make images

- Write what the picture should show, and choose the format, the size and the number of images, up to 4. "+" adds images as references, up to 14 for Google and 16 for the others. OpenAI also has a quality, which changes the price. The price next to "Generate" is an estimate, the service charges for each image. OpenAI publishes no prices for 2K and 4K.
- Without a format, OpenAI makes the picture in the format of the first reference, or a square one.
- The results stay on your computer with their prompts until you delete them. "Save to collection" copies an image to the image folder, and only then it is uploaded to your CDN.
- "Change with AI" in the right panel of the Images tab opens AI Tools with the selected images as references. The originals stay. The result can be saved as a new image, or as a new version of the original: the old picture stays in the list of old versions, and published pages show it until you update their links.
- "Use again" at a request puts its prompt, references and settings back into the right panel. The search finds old prompts.
- "Suggest" in the block "Description and tags" writes a description and tags for the selected image. You can edit them, and they are saved only with "Save". For several images a window shows all suggestions, and you choose which ones are saved. Tags that your collection already has are preferred, new ones are marked with +.
- "Stop" ends the waiting, but the service can still charge for images that it has started.
- The prompt and the references are sent to the chosen service. For suggestions the main service gets the image and the tags of the collection. CIT asks Google not to store the requests, and OpenAI for all requests except new images without references, where it has no such option. For a custom API the rules of its service apply.
- Google puts an invisible SynthID watermark into all images.
