import { print } from '@moojo/misc'
import { switchOn } from '@moojo/misc-constructs'
import yargs from 'yargs'

import { auditDeps } from './audit-deps.js'

export function run(args: string[]) {
  return yargs(args)
    .command(
      '$0',
      'Detect and possibly fix dependency declaration violations in modules.',
      yargs => {
        return yargs
          .option('fix', {
            describe: 'whether to attempt to auto-fix the detected violations.',
            type: 'boolean',
            default: false,
          })
          .option('json', {
            describe: 'output results in JSON format',
            type: 'boolean',
            default: false,
          })
          .option('paths', {
            describe: 'Specific paths to scan. If omitted scans the entire monorepo',
            type: 'string',
            array: true,
            default: [] as string[],
          })
          .option('local-import-js-extension', {
            describe: 'Whether to require imports of local file to use a ".js" extension',
            type: 'boolean',
            default: true,
          })
      },
      async argv => {
        const out = await auditDeps(process.cwd(), print, argv.paths, {
          doFix: argv.fix,
          useJson: argv.json,
          enableJsImports: argv['local-import-js-extension'],
          resolveFromNpm: true,
        })
        process.exitCode = switchOn(out, { err: () => 1, success: () => 0 })
      },
    )
    .help()
    .alias('help', 'h')
    .parse()
}
