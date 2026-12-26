import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT } from './TestProject.js';

export const API_KEY = 'secret-api-key';

/** @typedef {(name: string, input?: object) => Promise<{ data: any, content: any[], isError: boolean }>} CallTool */

/**
 * @param {import('./TestProject.js').TestProject} project
 * @param {(call: CallTool, client: Client) => Promise<void>} run
 */
export async function withAgent(project, run) {
  fs.writeFileSync(path.join(project.folder, 'API_KEY'), API_KEY);
  let client = new Client({
    name: 'test',
    version: '1.0.0',
  });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [
      path.join(PROJECT_ROOT, 'bin/cit.js'),
      'mcp',
      project.folder,
    ],
    stderr: 'ignore',
  }));
  try {
    await run(async (name, input = {}) => {
      let { content, isError = false } = /** @type {{ content: any[], isError?: boolean }} */ (await client.callTool({
        name,
        arguments: /** @type {Record<string, unknown>} */ (input),
      }));
      assert.ok(!JSON.stringify(content).includes(API_KEY), 'the answer contains the API key');
      let isJson = content[0].text.startsWith('{');
      return {
        data: isJson ? JSON.parse(content[0].text) : content[0].text,
        content,
        isError,
      };
    }, client);
  } finally {
    await client.close();
  }
}
