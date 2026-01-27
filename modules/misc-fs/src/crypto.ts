import { MiscCrypto } from '@moojo/misc-crypto'
import { getPlatform } from '@moojo/node-platform'

export const crypto = new MiscCrypto(getPlatform())
