import { FakeVideoService } from './FakeVideoService.js';
import { createImage } from './TestProject.js';

/** Google Gemini on this computer. The prompt tells how it answers */
export class FakeGemini extends FakeVideoService {

  key = 'gemini key';
  /** Bodies of the requests
   * @type {any[]} */
  prompts = [];
  picture = createImage('from Gemini');
  /** Answer for a picture that has to be described */
  description = {
    description: 'A red chair',
    tags: [
      'chair',
    ],
  };
  /** Requests with the word "slow" wait for it */
  release = () => {};
  #isReleased = new Promise((resolve) => {
    this.release = () => resolve(undefined);
  });

  /** @returns {AiConfig} */
  get config() {
    return {
      service: 'gemini',
      gemini: {
        apiUrl: this.url,
      },
    };
  }

  /** @type {FakeVideoService['respond']} */
  async respond({ method, headers }, res, { pathname }, body, answer) {
    if (method !== 'POST' || pathname !== '/v1beta/interactions') {
      answer(null, 404);
      return;
    }
    if (headers['x-goog-api-key'] !== this.key) {
      answer({
        error: {
          code: 'authentication',
          message: 'API key not valid.',
        },
      }, 401);
      return;
    }
    let request = JSON.parse(body.toString());
    this.prompts.push(request);
    let { text } = request.input[0];
    if (text.includes('slow')) {
      await this.#isReleased;
    }
    if (text.includes('refused')) {
      answer({
        status: 'completed',
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: 'This is against the rules.',
              },
            ],
          },
        ],
      });
      return;
    }
    if (request.response_format.type === 'text') {
      answer({
        status: 'completed',
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: JSON.stringify(this.description),
              },
            ],
          },
        ],
      });
      return;
    }
    answer({
      id: 'interaction',
      status: 'completed',
      steps: [
        {
          type: 'thought',
        },
        {
          type: 'model_output',
          content: [
            {
              type: 'image',
              mime_type: 'image/png',
              data: this.picture.toString('base64'),
            },
          ],
        },
      ],
    });
  }
}

export default FakeGemini;
