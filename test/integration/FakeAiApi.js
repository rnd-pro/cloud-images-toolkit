import { FakeVideoService } from './FakeVideoService.js';
import { createImage } from './TestProject.js';

/** A service with the API of OpenAI on this computer. The prompt tells how it answers */
export class FakeAiApi extends FakeVideoService {

  /** @type {{ path: string, authorization?: string, body: string }[]} */
  received = [];
  picture = createImage('from the custom API');
  /** @type {string} */
  description = '```json\n{"description": "A red chair", "tags": ["chair"]}\n```';

  /** @type {FakeVideoService['respond']} */
  async respond({ headers }, res, { pathname }, body, answer) {
    let text = body.toString();
    this.received.push({
      path: pathname,
      authorization: headers.authorization,
      body: text,
    });
    if (pathname === '/picture') {
      res.end(this.picture);
    } else if (pathname === '/v1/chat/completions') {
      answer({
        choices: [
          {
            message: {
              content: this.description,
            },
          },
        ],
      });
    } else if (text.includes('no credits')) {
      // Such services exist: an error with the status 200
      answer({
        error: {
          code: 402,
          message: 'Insufficient credits.',
        },
      });
    } else if (pathname === '/v1/images/generations') {
      answer({
        data: [
          {
            url: `${this.url}/picture`,
          },
        ],
      });
    } else if (pathname === '/v1/images/edits') {
      answer({
        data: [
          {
            b64_json: this.picture.toString('base64'),
          },
        ],
      });
    } else {
      res.writeHead(404);
      res.end('<h1>Not found</h1>');
    }
  }
}

export default FakeAiApi;
