#!/usr/bin/env node

import { runCommand } from '../src/node/cli/index.js';

process.exitCode = await runCommand(process.argv.slice(2));
