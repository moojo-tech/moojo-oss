#!/usr/bin/env -S node --enable-source-maps

import { hideBin } from 'yargs/helpers'

import { run } from './audit-deps-cli.js'

export async function main() {
  const args = hideBin(process.argv)
  await run(args)
}

// eslint-disable-next-line no-console
main().catch(e => console.error(e))
