#!/usr/bin/env -S node --enable-source-maps
/* eslint-disable no-console */
import { hideBin } from 'yargs/helpers'

import { run } from './thoughtwave-cli.js'

export async function main() {
  const args = hideBin(process.argv)
  await run(args)
}

main().catch(e => {
  console.error(e)
  process.exit(1) // eslint-disable-line no-process-exit
})
