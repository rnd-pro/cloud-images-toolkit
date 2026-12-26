import { Console } from 'console';
import { parseArgs } from 'util';

/**
 * Works until the agent closes the connection
 * @param {string[]} args - the project folder, for agents that can not start a program in a folder
 * @returns {Promise<number>}
 */
export async function mcp(args) {
  let { positionals: [folder] } = parseArgs({
    args,
    allowPositionals: true,
  });
  if (folder) {
    process.chdir(folder);
  }
  // The standard output belongs to the protocol, so the log goes to the error output
  globalThis.console = new Console(process.stderr);
  // A regular exit saves the sync data
  ['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => process.exit(0)));

  let { startMcpServer } = await import('../mcp/server.js');
  startMcpServer();
  return 0;
}

export default mcp;
