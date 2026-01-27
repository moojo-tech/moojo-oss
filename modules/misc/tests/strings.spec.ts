import {
  formatNumber,
  partition,
  pluralize,
  threeWaySplit,
  toReasonableFileName,
  trimTrailing,
} from '../src/strings.js'

describe('strings', () => {
  describe('trimTrailing()', () => {
    test('removes any number of consecutive occurrences of the given suffix string', () => {
      expect(trimTrailing('abx', 'x')).toEqual('ab')
      expect(trimTrailing('abxxx', 'x')).toEqual('ab')
      expect(trimTrailing('xabxxx', 'x')).toEqual('xab')
      expect(trimTrailing('_p_q_', '_')).toEqual('_p_q')
      expect(trimTrailing('//ab////', '/')).toEqual('//ab')
      expect(trimTrailing('pqcdcd', 'cd')).toEqual('pq')
      expect(trimTrailing('pq', '')).toEqual('pq')
    })
  })
  describe('toReasonableFileName', () => {
    test('if the input contains only alphnumeric symbols, dash, underscore, return it as-is', () => {
      expect(toReasonableFileName('abc')).toEqual('abc')
      expect(toReasonableFileName('123')).toEqual('123')
      expect(toReasonableFileName('abc123')).toEqual('abc123')
      expect(toReasonableFileName('a-b_c')).toEqual('a-b_c')
    })
    test('retains case', () => {
      expect(toReasonableFileName('Abc')).toEqual('Abc')
      expect(toReasonableFileName('aBc')).toEqual('aBc')
      expect(toReasonableFileName('aBc123')).toEqual('aBc123')
    })
    test('converts other symbosl to underscores', () => {
      expect(toReasonableFileName('$a^b@c*d;e')).toEqual('_a_b_c_d_e')
    })
  })
  describe('partition', () => {
    test('when given a single predicate that is always positive, returns the input', () => {
      expect(partition('', () => true)).toEqual([''])
      expect(partition('abc', () => true)).toEqual(['abc'])
      expect(partition('abc123', () => true)).toEqual(['abc123'])
      expect(partition('a-b_c', () => true)).toEqual(['a-b_c'])
    })
    test('returns the consecutive substrings that matches each of the predictes, in order', () => {
      expect(
        partition(
          'abcABC',
          c => c.toLowerCase() === c,
          c => c.toUpperCase() === c,
        ),
      ).toEqual(['abc', 'ABC'])
      expect(
        partition(
          'abcdefg58',
          c => c >= 'A',
          c => c >= '0' && c <= '9',
        ),
      ).toEqual(['abcdefg', '58'])
      expect(
        partition(
          'ab___$@*_xyz',
          c => c !== '_',
          c => c === '_',
          c => c !== '_',
          c => c === '_',
          () => true,
        ),
      ).toEqual(['ab', '___', '$@*', '_', 'xyz'])
    })
    test('if a predicate matches nothing, the corresponding part in the return value is an empty string', () => {
      expect(
        partition(
          '123',
          c => c >= 'A',
          c => c >= '0' && c <= '9',
          c => c >= 'A',
        ),
      ).toEqual(['', '123', ''])
    })
    test('yells if the string is not fully exaushted', () => {
      expect(() => partition('5812ABC', c => c >= '0' && c <= '9')).toThrow(
        'The input string could not be fully partitioned (remainder: "ABC")',
      )
    })
  })
  describe('threeWaySplit', () => {
    test('basic functionality', () => {
      expect(
        threeWaySplit(
          'ABCDE_AA_aa_bb_BB_pqr[^@$b_lmnopq',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: 'ABCDE', mid: '_AA_aa_bb_BB_pqr[^@$b_', suffix: 'lmnopq' })
    })
    test('suffix can be empty', () => {
      expect(
        threeWaySplit(
          'ABCDE_12',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: 'ABCDE', mid: '_12', suffix: '' })
    })
    test('mid can be empty', () => {
      expect(
        threeWaySplit(
          'ABCDEabcde',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: 'ABCDE', mid: '', suffix: 'abcde' })
    })
    test('prefix can be empty', () => {
      expect(
        threeWaySplit(
          '12abcde',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: '', mid: '12', suffix: 'abcde' })
    })
    test('prefix and mid can be empty', () => {
      expect(
        threeWaySplit(
          'abcde',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: '', mid: '', suffix: 'abcde' })
    })
    test('suffix and mid can be empty', () => {
      expect(
        threeWaySplit(
          'XYZ',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'a' && c <= 'z',
        ),
      ).toEqual({ prefix: 'XYZ', mid: '', suffix: '' })
    })
    test('suffix and prefix can be empty', () => {
      const output = threeWaySplit(
        '31415926',
        c => c >= 'A' && c <= 'Z',
        c => c >= 'a' && c <= 'z',
      )
      expect(output).toEqual({ prefix: '', mid: '31415926', suffix: '' })
    })
    test('when the input is empty, prefix + mid + suffix are empty', () => {
      expect(
        threeWaySplit(
          '',
          () => true,
          () => true,
        ),
      ).toEqual({ prefix: '', mid: '', suffix: '' })
    })
    test('prefix and suffix do not overalp', () => {
      expect(
        threeWaySplit(
          'ABCDE',
          c => c >= 'A' && c <= 'Z',
          c => c >= 'A' && c <= 'Z',
        ),
      ).toEqual({ prefix: 'ABCDE', mid: '', suffix: '' })
    })
  })
  describe('pluralize', () => {
    test('should be singular when count is 1', () => {
      expect(pluralize('foo', 1)).toEqual('foo')
    })
    test('should be plural when count is different from 1', () => {
      expect(pluralize('foo', 2)).toEqual('foos')
      expect(pluralize('foo', -2)).toEqual('foos')
      expect(pluralize('foo', 0)).toEqual('foos')
    })
  })
  describe('formatNumber', () => {
    test('should format thousands correctly', () => {
      expect(formatNumber(1500)).toEqual('1.5K')
      expect(formatNumber(1000)).toEqual('1K')
      expect(formatNumber(999)).toEqual('999')
      expect(formatNumber(510475)).toEqual('510.4K')
    })

    test('should format millions correctly', () => {
      expect(formatNumber(2000000)).toEqual('2M')
      expect(formatNumber(2500000)).toEqual('2.5M')
      expect(formatNumber(999999)).toEqual('999.9K')
    })

    test('should format billions correctly', () => {
      expect(formatNumber(3000000000)).toEqual('3B')
      expect(formatNumber(3500000000)).toEqual('3.5B')
      expect(formatNumber(999999999)).toEqual('999.9M')
    })

    test('should format trillions correctly', () => {
      expect(formatNumber(4000000000000)).toEqual('4T')
      expect(formatNumber(4500000000000)).toEqual('4.5T')
      expect(formatNumber(999999999999)).toEqual('999.9B')
    })

    test('should handle negative numbers', () => {
      expect(formatNumber(-510475)).toEqual('-510.4K')
      expect(formatNumber(-2000000)).toEqual('-2M')
    })

    test('should handle zero correctly', () => {
      expect(formatNumber(0)).toEqual('0')
    })

    test('should throw an error for numbers too large', () => {
      expect(() => formatNumber(1e15)).toThrow(
        'The inputted number is too large (quadrillion and beyond is unsupported)',
      )
    })

    test('should format with commas correctly', () => {
      expect(formatNumber(1500, 'COMMAS')).toEqual('1,500')
      expect(formatNumber(1000000, 'COMMAS')).toEqual('1,000,000')
      expect(formatNumber(999999999, 'COMMAS')).toEqual('999,999,999')
      expect(formatNumber(0, 'COMMAS')).toEqual('0')
      expect(formatNumber(-510475, 'COMMAS')).toEqual('-510,475')
    })
  })
})
