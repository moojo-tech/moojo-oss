import type { Platform } from '@moojo/platform'
import { z } from 'zod'

import {
  type NodeCryptoKey,
  arrayBufferToHex,
  bufferSourceToString,
  cipherToPlain,
  DECRYPTION_ALGORITHM_NAME,
  HASH_NAME,
  hexToArrayBuffer,
  PRIVATE_KEY_EXPORT_FORMAT,
  PUBLIC_EXPONENT,
  serializeKey,
  SIGNING_ALGORITHM_NAME,
  stringToBufferSource,
} from './misc-crypto-internal.js'
import { PublicKey, PublicKeyScheme } from './public-key.js'

/** Zod schema for serialized private key. */
const PrivateKeyScheme = z.object({
  bytesHex: z.string(),
  publicKey: PublicKeyScheme,
})
export type PrivateKeyScheme = z.infer<typeof PrivateKeyScheme>

/** Represents an RSA private key for signing and decryption. */
export class PrivateKey {
  private constructor(
    private readonly platform: Platform,
    private readonly signingKey: NodeCryptoKey,
    private readonly decryptionKey: NodeCryptoKey,
    readonly publicKey: PublicKey,
  ) {}

  /** Generates a new RSA key pair. */
  static async create(platform: Platform) {
    const keyPair = await platform.subtle.generateKey(
      {
        name: SIGNING_ALGORITHM_NAME,
        modulusLength: 3072,
        publicExponent: PUBLIC_EXPONENT,
        hash: HASH_NAME,
      },
      true,
      ['sign'], // Does not really matter. We merely use the generated key for key material.
    )

    const publicSerialized = await serializeKey(platform, keyPair.publicKey)
    const publicKey = await PublicKey.parse(platform, publicSerialized)

    const privateSerialized = await serializeKey(platform, keyPair.privateKey)
    const { signingKey, decryptionKey } = await PrivateKey.keysFromSerialized(platform, privateSerialized)

    return new PrivateKey(platform, signingKey, decryptionKey, publicKey)
  }

  /**
   * @param u an object that was returned by an earlier call to .export()
   * @returns a new PrivateKey object
   */
  static async parse(platform: Platform, u: unknown) {
    const parsed = PrivateKeyScheme.parse(u)

    const { signingKey, decryptionKey } = await PrivateKey.keysFromSerialized(platform, parsed.bytesHex)
    const publicKey = await PublicKey.parse(platform, parsed.publicKey)
    return new PrivateKey(platform, signingKey, decryptionKey, publicKey)
  }

  /** Imports signing and decryption keys from serialized hex data. */
  private static async keysFromSerialized(platform: Platform, bytesHex: string) {
    const keyData = hexToArrayBuffer(bytesHex)
    const signingKey = await platform.subtle.importKey(
      PRIVATE_KEY_EXPORT_FORMAT,
      keyData,
      { name: SIGNING_ALGORITHM_NAME, hash: { name: HASH_NAME } },
      true,
      ['sign'],
    )

    const decryptionKey = await platform.subtle.importKey(
      PRIVATE_KEY_EXPORT_FORMAT,
      keyData,
      { name: DECRYPTION_ALGORITHM_NAME, hash: { name: HASH_NAME } },
      true,
      ['decrypt'],
    )

    return { signingKey, decryptionKey }
  }

  /**
   * @returns an plain Javascript object that can be safely JSON.stringify()-ed. Can be passed as an argument to
   *    .parse()
   */
  async export(): Promise<PrivateKeyScheme> {
    const unparsed: PrivateKeyScheme = {
      publicKey: await this.publicKey.export(),
      bytesHex: await serializeKey(this.platform, this.signingKey),
    }

    return PrivateKeyScheme.parse(unparsed)
  }

  /** Signs a message and returns the signature as a hex string. */
  async signMessage(message: string) {
    const signature = await this.platform.subtle.sign(
      { name: SIGNING_ALGORITHM_NAME },
      this.signingKey,
      stringToBufferSource(this.platform, message),
    )
    return arrayBufferToHex(signature)
  }

  /** Decrypts a hex-encoded ciphertext and returns the plaintext. */
  async decrypt(cipertextAsHexString: string): Promise<string> {
    const ciphertextBuffer = hexToArrayBuffer(cipertextAsHexString)
    const plaintextBuffer = await cipherToPlain(this.platform, ciphertextBuffer, this.decryptionKey)
    return bufferSourceToString(this.platform, plaintextBuffer)
  }
}
