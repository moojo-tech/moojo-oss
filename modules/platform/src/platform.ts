import { getPlatform } from '@moojo/node-platform'

const p = getPlatform()
export type Platform = typeof p
export const platform: Platform = p
