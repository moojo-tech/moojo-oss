import { getPlatform } from '@moojo/node-platform'

import { MiscCrypto } from '../src/misc-crypto.js'

describe('misc-crypto', () => {
  const miscCrypto = new MiscCrypto(getPlatform())

  describe('computeHash', () => {
    test('different input yield different outputs', async () => {
      const a = await miscCrypto.computeHash('pqr-1')
      const b = await miscCrypto.computeHash('pqr-2')
      expect(a).not.toEqual(b)
    })
    test('same inputs yield same outputs', async () => {
      const a = await miscCrypto.computeHash('pqr-1')
      const b = await miscCrypto.computeHash('pqr-2')
      const c = await miscCrypto.computeHash('pqr-1')
      const d = await miscCrypto.computeHash('pqr-2')
      expect(a).toEqual(c)
      expect(b).toEqual(d)
    })
    test('algorithm affects the length of the output', async () => {
      expect(await miscCrypto.computeHash('lorem ipsum', 'SHA-256')).toHaveLength(64)
      expect(await miscCrypto.computeHash('lorem ipsum', 'SHA-384')).toHaveLength(96)
      expect(await miscCrypto.computeHash('lorem ipsum', 'SHA-512')).toHaveLength(128)
    })
    test('in a given algorithm the output has a constant length, regardless of the length of the input', async () => {
      expect(await miscCrypto.computeHash('the quick', 'SHA-256')).toHaveLength(64)
      expect(await miscCrypto.computeHash('brown', 'SHA-256')).toHaveLength(64)
      expect(await miscCrypto.computeHash('fox jumps over the lazy dog', 'SHA-256')).toHaveLength(64)
    })
  })
})
