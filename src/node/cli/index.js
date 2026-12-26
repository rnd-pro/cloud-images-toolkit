import fs from 'fs';
import { getPath } from '../getPath.js';

const HELP = `Usage: cit [command]

  cit                   Open the dashboard and upload images while it is running
  cit init [cdn]        Create the config, the image folder and .gitignore entries
  cit sync              Upload new and changed images and exit
  cit check             Find problems in the collections without changing anything
    --offline           Do not check images on the CDN
  cit mcp [folder]      Give an AI agent access to the collections of a project over MCP

  cit --help            Show this text
  cit --version         Show the version`;

/** @type {Record<string, (args: string[]) => Promise<number>>} */
const COMMANDS = {
  init: async (args) => (await import('./init.js')).init(args),
  sync: async (args) => (await import('./sync.js')).sync(args),
  check: async (args) => (await import('./check.js')).check(args),
  mcp: async (args) => (await import('./mcp.js')).mcp(args),
  '--help': async () => {
    console.log(HELP);
    return 0;
  },
  '--version': async () => {
    console.log(JSON.parse(fs.readFileSync(getPath('./package.json'), 'utf8')).version);
    return 0;
  },
};

/**
 * @param {string[]} args
 * @returns {Promise<number>} exit code
 */
export async function runCommand([name, ...args]) {
  try {
    if (!name) {
      return await (await import('./dashboard.js')).dashboard();
    }
    if (!Object.hasOwn(COMMANDS, name)) {
      throw new Error(`Unknown command: ${name}\n\n${HELP}`);
    }
    return await COMMANDS[name](args);
  } catch (error) {
    console.error(`🔴 ${error.message}`);
    return 1;
  }
}

export default runCommand;
