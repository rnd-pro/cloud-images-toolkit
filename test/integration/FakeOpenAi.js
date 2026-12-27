import { FakeVideoService } from './FakeVideoService.js';
import { createImage } from './TestProject.js';

/** OpenAI on this computer. The prompt tells how it answers */
export class FakeOpenAi extends FakeVideoService {

  key = 'openai key';
  /** @type {{ path: string, body: any }[]} */
  prompts = [];
  picture = createImage('from OpenAI');
  description = {
    description: 'A red chair',
    tags: [
      'chair',
    ],
  };

  /** @type {FakeVideoService['respond']} */
  async respond({ headers }, res, { pathname }, body, answer) {
    if (headers.authorization !== `Bearer ${this.key}`) {
      answer({
        error: {
          message: 'Incorrect API key provided.',
        },
      }, 401);
      return;
    }
    let request = JSON.parse(body.toString());
    this.prompts.push({
      path: pathname,
      body: request,
    });
    if (pathname === '/v1/responses') {
      answer({
        status: 'completed',
        output: [
          {
            type: 'reasoning',
          },
          {
            type: 'message',
            content: [
              this.description ? {
                type: 'output_text',
                text: JSON.stringify(this.description),
              } : {
                type: 'refusal',
                refusal: 'I can not describe it.',
              },
            ],
          },
        ],
      });
      return;
    }
    if (request.prompt.includes('refused')) {
      answer({
        error: {
          type: 'image_generation_user_error',
          code: 'moderation_blocked',
          message: 'Your request was rejected.',
        },
      }, 400);
      return;
    }
    answer({
      created: 1,
      data: [
        {
          b64_json: this.picture.toString('base64'),
        },
      ],
    });
  }
}

export default FakeOpenAi;
