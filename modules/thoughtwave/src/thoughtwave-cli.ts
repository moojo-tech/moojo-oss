/* eslint-disable no-console */
import path from 'path'
import yargs from 'yargs'

import { runThoughtwave } from './thoughtwave.js'

export async function run(args: string[]): Promise<void> {
  const argv = await yargs(args)
    .usage('Usage: $0 [options] [prompt]')
    .positional('prompt', {
      describe: 'Initial prompt to start the conversation',
      type: 'string',
    })
    .option('config', {
      describe: 'Path to team configuration file (uses built-in default team if not specified)',
      type: 'string',
    })
    .option('log-dir', {
      describe: 'Directory to store session logs',
      type: 'string',
      default: path.resolve(process.cwd(), 'logs'),
    })
    .option('allow-writes', {
      describe: 'Enable write operations (file modifications, command execution)',
      type: 'boolean',
      default: false,
    })
    .option('print', {
      alias: 'p',
      describe: 'Print response to a single prompt and exit (non-interactive mode). Requires a prompt.',
      type: 'boolean',
      default: false,
    })
    .help()
    .alias('help', 'h')
    .parse()

  // Extract positional prompt (first non-option argument)
  const prompt = argv._.length > 0 ? String(argv._[0]) : undefined

  // Validate: -p requires a prompt
  if (argv.print && !prompt) {
    console.error('Error: --print (-p) mode requires a prompt argument')
    process.exitCode = 1
    return
  }

  await runThoughtwave({
    configPath: argv.config ? path.resolve(argv.config) : undefined,
    logDir: path.resolve(argv.logDir),
    allowWrites: argv.allowWrites,
    printMode: argv.print,
    prompt,
  })
}
