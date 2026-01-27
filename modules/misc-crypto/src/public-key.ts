import type { Platform } from '@moojo/platform'
import { z } from 'zod'

import {
  arrayBufferToHex,
  DECRYPTION_ALGORITHM_NAME,
  HASH_NAME,
  hexToArrayBuffer,
  plainToCipher,
  PUBLIC_KEY_EXPORT_FORMAT,
  serializeKey,
  SIGNING_ALGORITHM_NAME,
  stringToBufferSource,
} from './misc-crypto-internal.js'

export const PublicKeyScheme = z.string()
export type PublicKeyScheme = z.infer<typeof PublicKeyScheme>

export class PublicKey {
  constructor(
    private readonly platform: Platform,
    private readonly verificationKey: CryptoKey,
    private readonly encryptionKey: CryptoKey,
  ) {}

  async verifySignature(hexStringSignature: string, message: string) {
    const signature = hexToArrayBuffer(hexStringSignature)
    const ret = await this.platform.subtle.verify(
      { name: SIGNING_ALGORITHM_NAME },
      this.verificationKey,
      signature,
      stringToBufferSource(this.platform, message),
    )
    return ret
  }

  async encrypt(plaintext: string): Promise<string> {
    const plaintextBuffer = stringToBufferSource(this.platform, plaintext)
    const ciphertextBuffer = await plainToCipher(this.platform, plaintextBuffer, this.encryptionKey)
    return arrayBufferToHex(ciphertextBuffer)
  }

  async export(): Promise<PublicKeyScheme> {
    const unparsed = await serializeKey(this.platform, this.verificationKey)
    return PublicKeyScheme.parse(unparsed)
  }

  static async parse(platform: Platform, u: unknown) {
    const parsed = PublicKeyScheme.parse(u)
    const keyData = hexToArrayBuffer(parsed)

    const verificationKey = await platform.subtle.importKey(
      PUBLIC_KEY_EXPORT_FORMAT,
      keyData,
      { name: SIGNING_ALGORITHM_NAME, hash: { name: HASH_NAME } },
      true,
      ['verify'],
    )

    const encryptionKey = await platform.subtle.importKey(
      PUBLIC_KEY_EXPORT_FORMAT,
      keyData,
      { name: DECRYPTION_ALGORITHM_NAME, hash: { name: HASH_NAME } },
      true,
      ['encrypt'],
    )

    return new PublicKey(platform, verificationKey, encryptionKey)
  }

  zod() {}
}
