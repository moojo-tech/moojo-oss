import type { Platform } from '@moojo/platform'
import type { webcrypto } from 'crypto'

export type NodeCryptoKey = webcrypto.CryptoKey

export function stringToBufferSource(platform: Platform, str: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(platform.textEncoder().encode(str))
}

export function bufferSourceToString(platform: Platform, bufferSource: BufferSource): string {
  return platform.textDecoder().decode(bufferSource)
}

export const HASH_NAME = 'SHA-256'
export const SIGNING_ALGORITHM_NAME = 'RSASSA-PKCS1-v1_5'
export const DECRYPTION_ALGORITHM_NAME = 'RSA-OAEP'
export const PUBLIC_EXPONENT = new Uint8Array([0x01, 0x00, 0x01]) // 65537

export const PRIVATE_KEY_EXPORT_FORMAT = 'pkcs8'
export const PUBLIC_KEY_EXPORT_FORMAT = 'spki'

export async function serializeKey(platform: Platform, k: NodeCryptoKey) {
  const data = await platform.subtle.exportKey(
    k.type === 'private' ? PRIVATE_KEY_EXPORT_FORMAT : PUBLIC_KEY_EXPORT_FORMAT,
    k,
  )
  return arrayBufferToHex(data)
}

export function arrayBufferToHex(input: ArrayBuffer) {
  return Array.from(new Uint8Array(input))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function hexToArrayBuffer(hex: string): Uint8Array<ArrayBuffer> {
  const keyData = new Uint8Array(Math.ceil(hex.length / 2))
  for (let i = 0; i < keyData.length; ++i) {
    const curr = hex.substring(i * 2, i * 2 + 2)
    const parsed = parseInt(curr, 16)
    if (!Number.isInteger(parsed)) {
      throw new Error(`invalid byte found at position ${i}: ${JSON.stringify(curr)}`)
    }
    keyData[i] = parsed
  }

  return keyData
}

export async function plainToCipher(
  platform: Platform,
  plaintextBuffer: Uint8Array<ArrayBuffer>,
  cryptoKey: NodeCryptoKey,
) {
  try {
    return await platform.subtle.encrypt({ name: DECRYPTION_ALGORITHM_NAME }, cryptoKey, plaintextBuffer)
  } catch (e) {
    throw new Error(`could not encrypt: ${e}`)
  }
}

export async function cipherToPlain(
  platform: Platform,
  ciphertextBuffer: Uint8Array<ArrayBuffer>,
  cryptoKey: NodeCryptoKey,
) {
  try {
    return await platform.subtle.decrypt({ name: DECRYPTION_ALGORITHM_NAME }, cryptoKey, ciphertextBuffer)
  } catch (e) {
    throw new Error(`could not decrypt: ${e}`)
  }
}
