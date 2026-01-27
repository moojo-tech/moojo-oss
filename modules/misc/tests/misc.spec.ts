import { toUuidFormat } from '../src/misc.js'

describe('misc', () => {
  describe('toUuidFormat', () => {
    const run = (s: string) => toUuidFormat(Buffer.from(s, 'hex'))

    test('should correctly format a 16-byte buffer into UUID format', () => {
      expect(run('0123456789abcdef0123456789abcdef')).toBe('01234567-89ab-cdef-0123-456789abcdef')
    })

    test('should correctly format a buffer larger than 16 bytes', () => {
      expect(run('0123456789abcdef0123456789abcdef00')).toBe('01234567-89ab-cdef-0123-456789abcdef')
    })

    test('should throw an error for buffers smaller than 16 bytes', () => {
      expect(() => toUuidFormat(Buffer.alloc(0))).toThrow('Buffer length must be at least 16 bytes (received 0)')
      expect(() => run('0000111f0000111f0000222f0000111')).toThrow(
        'Buffer length must be at least 16 bytes (received 15)',
      )
    })

    test('should handle zero-filled buffers', () => {
      expect(toUuidFormat(Buffer.alloc(16, 0))).toBe('00000000-0000-0000-0000-000000000000')
    })

    test('should handle maximum value buffers', () => {
      expect(toUuidFormat(Buffer.alloc(16, 0xff))).toBe('ffffffff-ffff-ffff-ffff-ffffffffffff')
    })

    test('should output lower case letters', () => {
      expect(toUuidFormat(Buffer.from('AABBCCDDEEFFFFEEDDCCBBAA99887766', 'hex'))).toBe(
        'aabbccdd-eeff-ffee-ddcc-bbaa99887766',
      )
    })

    test('should handle exactly 16 bytes', () => {
      expect(toUuidFormat(Buffer.alloc(16, 0xa5))).toBe('a5a5a5a5-a5a5-a5a5-a5a5-a5a5a5a5a5a5')
    })
  })
})
