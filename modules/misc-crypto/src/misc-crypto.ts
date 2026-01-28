import type { Platform } from '@moojo/platform'

import { arrayBufferToHex, stringToBufferSource } from './misc-crypto-internal.js'
import { PrivateKey } from './private-key.js'
import { PublicKey } from './public-key.js'

export class MiscCrypto {
  constructor(private readonly platform: Platform) {}

  async computeHash(input: string | Uint8Array, hashAlgorithm: 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256') {
    let data: Uint8Array<ArrayBuffer>
    if (typeof input === 'string') {
      data = stringToBufferSource(this.platform, input)
    } else {
      data = new Uint8Array(input.byteLength)
      data.set(input)
    }
    const hashBuffer = await this.platform.subtle.digest(hashAlgorithm, data)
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
