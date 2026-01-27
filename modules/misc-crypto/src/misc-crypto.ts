import type { Platform } from '@moojo/platform'

import { arrayBufferToHex, stringToBufferSource } from './misc-crypto-internal.js'
import { PrivateKey } from './private-key.js'
import { PublicKey } from './public-key.js'

export class MiscCrypto {
  constructor(private readonly platform: Platform) {}

  async computeHash(input: string | ArrayBufferView, hashAlgorithm: 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256') {
    const hashBuffer = await this.platform.subtle.digest(
      hashAlgorithm,
      typeof input === 'string' ? stringToBufferSource(this.platform, input) : input,
    )
    return arrayBufferToHex(hashBuffer)
  }

  uuid() {
    return this.platform.uuid()
  }

  async createPrivateKey() {
    return await PrivateKey.create(this.platform)
  }

  async parsePrivateKey(u: unknown) {
    return await PrivateKey.parse(this.platform, u)
  }

  async parsePublicKey(u: unknown) {
    return await PublicKey.parse(this.platform, u)
  }
}
