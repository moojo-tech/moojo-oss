import { findDups, groupBy, partitionBySize, pickRandom, shuffle, sortBy, uniqueBy } from '../src/arrays.js'

describe('arrays', () => {
  describe('sortBy', () => {
    test('sorts using the given key function', () => {
      const input = ['luke', 'han', 'chewbacca', 'r2-d2']
      expect(sortBy(input, at => at.length)).toEqual(['han', 'luke', 'r2-d2', 'chewbacca'])
      expect(sortBy(input, at => at[at.length - 1])).toEqual(['r2-d2', 'chewbacca', 'luke', 'han'])
    })
    test('input array is not modified', () => {
      const input = ['luke', 'han', 'chewbacca', 'r2-d2']
      const output = sortBy(input, at => at.length)

      expect(output).toEqual(['han', 'luke', 'r2-d2', 'chewbacca'])
      expect(input).toEqual(['luke', 'han', 'chewbacca', 'r2-d2'])
    })
    test('the sort is stable', () => {
      const input1 = [
        { k1: 'a', k2: 'b', v1: 'four' },
        { k1: 'a', k2: 'c', v1: 'scores' },
        { k1: 'a', k2: 'b', v1: 'and' },
        { k1: 'a', k2: 'c', v1: 'seven' },
        { k1: 'a', k2: 'b', v1: 'years' },
        { k1: 'a', k2: 'c', v1: 'ago' },
      ]
      expect(sortBy(input1, at => at.k1).map(at => at.v1)).toEqual(['four', 'scores', 'and', 'seven', 'years', 'ago'])
      expect(sortBy(input1, at => at.k2).map(at => at.v1)).toEqual(['four', 'and', 'years', 'scores', 'seven', 'ago'])
    })

    test('sorts using multiple keys', () => {
      const input = [
        { name: 'Alice', age: 30, city: 'New York' },
        { name: 'Bob', age: 25, city: 'SF' },
        { name: 'Charlie', age: 30, city: 'Denver' },
        { name: 'David', age: 25, city: 'Orlando' },
      ]

      // Sort by age (primary) and name (secondary)
      expect(
        sortBy(
          input,
          person => person.age,
          person => person.name,
        ),
      ).toEqual([
        { name: 'Bob', age: 25, city: 'SF' },
        { name: 'David', age: 25, city: 'Orlando' },
        { name: 'Alice', age: 30, city: 'New York' },
        { name: 'Charlie', age: 30, city: 'Denver' },
      ])

      // Sort by age (primary), city (secondary)
      expect(
        sortBy(
          input,
          person => person.age,
          person => person.city,
        ),
      ).toEqual([
        { name: 'David', age: 25, city: 'Orlando' },
        { name: 'Bob', age: 25, city: 'SF' },
        { name: 'Charlie', age: 30, city: 'Denver' },
        { name: 'Alice', age: 30, city: 'New York' },
      ])
    })

    test('can sort by three keys', () => {
      const input = [
        { id: 1, name: 'B', score: 90 },
        { id: 1, name: 'A', score: 100 },
        { id: 3, name: 'A', score: 90 },
        { id: 5, name: 'A', score: 90 },
        { id: 2, name: 'A', score: 90 },
        { id: 4, name: 'A', score: 90 },
      ]

      expect(
        sortBy(
          input,
          item => item.score,
          item => item.name,
          item => item.id,
        ),
      ).toEqual([
        { id: 2, name: 'A', score: 90 },
        { id: 3, name: 'A', score: 90 },
        { id: 4, name: 'A', score: 90 },
        { id: 5, name: 'A', score: 90 },
        { id: 1, name: 'B', score: 90 },
        { id: 1, name: 'A', score: 100 },
      ])
    })

    test('handles mixed string and number keys', () => {
      const input = [
        { id: 1, name: 'Z', score: 100 },
        { id: 1, name: 'A', score: 90 },
        { id: 2, name: 'B', score: 90 },
        { id: 2, name: 'Y', score: 100 },
      ]

      expect(
        sortBy(
          input,
          item => item.score,
          item => item.id,
          item => item.name,
        ),
      ).toEqual([
        { id: 1, name: 'A', score: 90 },
        { id: 2, name: 'B', score: 90 },
        { id: 1, name: 'Z', score: 100 },
        { id: 2, name: 'Y', score: 100 },
      ])
    })
  })
  describe('uniqueBy', () => {
    test('returns an empty array when given an empty input', () => {
      expect(uniqueBy([], x => x)).toEqual([])
    })
    test('when all elements are mapped to the same value, returns just the first one', () => {
      expect(uniqueBy(['the', 'quick', 'brown', 'fox', 'jumps'], () => 3)).toEqual(['the'])
    })
    test('retains a single element of each group of element that are mapped to the same value', () => {
      expect(uniqueBy(['a', 'b', 'c', 'a', 'c', 'c', 'a'], x => x)).toEqual(['a', 'b', 'c'])
    })
    test('the elements can be mapped to a number', () => {
      expect(uniqueBy(['aa', 'bb', 'xyz', 'pqr'], x => x.length)).toEqual(['aa', 'xyz'])
    })
    test('retains the first element of each group of element that are mapped to the same value', () => {
      expect(uniqueBy(['aa', 'AA', 'aA', 'Aa'], x => x.toLowerCase())).toEqual(['aa'])
      expect(uniqueBy(['AA', 'aa', 'aA', 'Aa'], x => x.toLowerCase())).toEqual(['AA'])
      expect(uniqueBy(['aA', 'aa', 'AA', 'Aa'], x => x.toLowerCase())).toEqual(['aA'])
    })
    test('retains the respective order of the elements in the input', () => {
      expect(uniqueBy(['a', 'b', 'b', 'a', 'b', 'b', 'b'], x => x)).toEqual(['a', 'b'])
      expect(uniqueBy(['b', 'a', 'a', 'a', 'a', 'a', 'a'], x => x)).toEqual(['b', 'a'])
      expect(uniqueBy(['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog'], x => x.length)).toEqual([
        'the',
        'quick',
        'over',
      ])
    })
    test('the input can be an iterable', () => {
      const myIterable = {
        *[Symbol.iterator]() {
          yield 4
          yield 8
          yield 11
          yield 7
          yield 9
          yield 15
        },
      }
      expect(uniqueBy(myIterable, x => x % 3)).toEqual([4, 8, 9])
    })
    test('the input can be an iterator', () => {
      expect(
        uniqueBy(
          (function* () {
            yield 4
            yield 8
            yield 11
            yield 7
            yield 9
            yield 15
          })(),
          x => x % 3,
        ),
      ).toEqual([4, 8, 9])
    })
  })
  describe('findDups', () => {
    test('returns an empty array when given an empty input', () => {
      expect(findDups([], x => x)).toEqual([])
    })
    test('when all elements are mapped to the same value, returns all of them', () => {
      expect(findDups(['the', 'quick', 'brown', 'fox', 'jumps'], () => 3)).toEqual([
        'the',
        'quick',
        'brown',
        'fox',
        'jumps',
      ])
    })
    test('returns all elements that are mapped to the same value', () => {
      expect(findDups(['a', 'b', 'c', 'd', 'a', 'c', 'c'], x => x)).toEqual(['a', 'c', 'a', 'c', 'c'])
    })
  })
  describe('groupBy', () => {
    test('returns an empty array when given an empty input', () => {
      expect(groupBy([], x => x)).toEqual({})
    })
    test('when all elements are mapped to the same value, returns just the first one', () => {
      expect(groupBy(['the', 'quick', 'brown', 'fox', 'jumps'], () => 3)).toEqual({
        3: ['the', 'quick', 'brown', 'fox', 'jumps'],
      })
    })
    test('retains a single element of each group of element that are mapped to the same value', () => {
      expect(groupBy(['a', 'b', 'c', 'a', 'c', 'a'], x => x)).toEqual({
        a: ['a', 'a', 'a'],
        b: ['b'],
        c: ['c', 'c'],
      })
    })
    test('the elements can be mapped to a number', () => {
      expect(groupBy(['aa', 'bb', 'xyz', 'pqr'], x => x.length)).toEqual({ 2: ['aa', 'bb'], 3: ['xyz', 'pqr'] })
    })
    test('retains the first element of each group of element that are mapped to the same value', () => {
      expect(groupBy(['aa', 'AA', 'aA', 'Aa'], x => x.toLowerCase())).toEqual({ aa: ['aa', 'AA', 'aA', 'Aa'] })
      expect(groupBy(['AA', 'aa', 'aA', 'Aa'], x => x.toLowerCase())).toEqual({ aa: ['AA', 'aa', 'aA', 'Aa'] })
      expect(groupBy(['aA', 'aa', 'AA', 'Aa'], x => x.toLowerCase())).toEqual({ aa: ['aA', 'aa', 'AA', 'Aa'] })
    })
    test('retains the respective order of the elements in the input', () => {
      expect(groupBy(['a', 'b', 'b', 'a', 'b'], x => x.length)).toEqual({ 1: ['a', 'b', 'b', 'a', 'b'] })
      expect(groupBy(['b', 'a', 'a', 'b', 'a'], x => x.length)).toEqual({ 1: ['b', 'a', 'a', 'b', 'a'] })
      expect(groupBy(['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog'], x => x.length)).toEqual({
        3: ['the', 'fox', 'the', 'dog'],
        4: ['over', 'lazy'],
        5: ['quick', 'brown', 'jumps'],
      })
    })
    test('the input can be an iterable', () => {
      const myIterable = {
        *[Symbol.iterator]() {
          yield 4
          yield 8
          yield 11
          yield 7
          yield 9
          yield 15
        },
      }
      expect(groupBy(myIterable, x => x % 3)).toEqual({ 0: [9, 15], 1: [4, 7], 2: [8, 11] })
    })
    test('the input can be an iterator', () => {
      expect(
        groupBy(
          (function* () {
            yield 4
            yield 8
            yield 11
            yield 7
            yield 9
            yield 15
          })(),
          x => x % 3,
        ),
      ).toEqual({ 0: [9, 15], 1: [4, 7], 2: [8, 11] })
    })
  })

  describe('partitionBySize', () => {
    test('should partitionBySize an array of numbers correctly', () => {
      const numbers = [1, 2, 3, 4, 5, 6, 7, 8]
      expect(partitionBySize(numbers, 3)).toEqual([
        [1, 2, 3],
        [4, 5, 6],
        [7, 8],
      ])
    })

    test('should partitionBySize an array of strings correctly', () => {
      const letters = ['a', 'b', 'c', 'd', 'e']
      expect(partitionBySize(letters, 2)).toEqual([['a', 'b'], ['c', 'd'], ['e']])
    })

    test('should return an array of single-element arrays when size is 1', () => {
      const numbers = [1, 2, 3]
      expect(partitionBySize(numbers, 1)).toEqual([[1], [2], [3]])
    })

    test('should return the entire array when size is greater than array length', () => {
      const numbers = [1, 2, 3]
      expect(partitionBySize(numbers, 5)).toEqual([[1, 2, 3]])
    })

    test('should return an empty array when given an empty array', () => {
      expect(partitionBySize([], 3)).toEqual([])
    })

    test('should throw an error when size is 0', () => {
      expect(() => partitionBySize([1, 2, 3], 0)).toThrow('Partition size must be greater than 0')
    })

    test('should throw an error when size is negative', () => {
      expect(() => partitionBySize([1, 2, 3], -2)).toThrow('Partition size must be greater than 0')
    })

    test('should work with arrays of objects', () => {
      const objects = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
      expect(partitionBySize(objects, 2)).toEqual([
        [{ id: 1 }, { id: 2 }],
        [{ id: 3 }, { id: 4 }],
      ])
    })
  })

  describe('shuffle', () => {
    test('returns an empty array when given an empty input', () => {
      expect(shuffle([])).toEqual([])
    })

    test('returns the same element when given a single element array', () => {
      expect(shuffle([42])).toEqual([42])
    })

    test('returns an array containing the same elements as the input', () => {
      const input = [1, 2, 3, 4, 5]
      const result = shuffle(input)
      expect(result.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
    })

    test('does not modify the original array', () => {
      const input = [1, 2, 3, 4, 5]
      shuffle(input)
      expect(input).toEqual([1, 2, 3, 4, 5])
    })

    test('returns a new array instance', () => {
      const input = [1, 2, 3]
      const result = shuffle(input)
      expect(result).not.toBe(input)
    })

    test('works with strings', () => {
      const input = ['a', 'b', 'c', 'd']
      const result = shuffle(input)
      expect(result.sort()).toEqual(['a', 'b', 'c', 'd'])
    })

    test('works with objects', () => {
      const obj1 = { id: 1 }
      const obj2 = { id: 2 }
      const obj3 = { id: 3 }
      const input = [obj1, obj2, obj3]
      const result = shuffle(input)
      expect(result).toHaveLength(3)
      expect(result).toContain(obj1)
      expect(result).toContain(obj2)
      expect(result).toContain(obj3)
    })

    test('the input can be an iterable', () => {
      const myIterable = {
        *[Symbol.iterator]() {
          yield 10
          yield 20
          yield 30
          yield 40
        },
      }
      const result = shuffle(myIterable)
      expect(result.sort((a, b) => a - b)).toEqual([10, 20, 30, 40])
    })

    test('the input can be an iterator', () => {
      const result = shuffle(
        (function* () {
          yield 'x'
          yield 'y'
          yield 'z'
        })(),
      )
      expect(result.sort()).toEqual(['x', 'y', 'z'])
    })

    test('the input can be an ArrayLike object', () => {
      const arrayLike = { 0: 'a', 1: 'b', 2: 'c', length: 3 }
      const result = shuffle(arrayLike)
      expect(result.sort()).toEqual(['a', 'b', 'c'])
    })

    test('produces different orderings over multiple calls', () => {
      // With 10 elements, there are 10! possible permutations (≈ 3.6 million)
      // The probability that ALL 100 shuffles produce the same result is astronomically small
      const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      const results = new Set<string>()

      for (let i = 0; i < 100; i++) {
        results.add(shuffle(input).join(','))
      }

      // We should have at least 2 different orderings (extremely likely with 100 tries)
      expect(results.size).toBeGreaterThan(1)
    })
  })

  describe('pickRandom', () => {
    test('should return the only item from single-item array', () => {
      const items = ['single']
      const result = pickRandom(items)
      expect(result).toBe('single')
    })

    test('should return an item from the array', () => {
      const items = ['a', 'b', 'c']
      const result = pickRandom(items)
      expect(items).toContain(result)
    })

    test('should return undefined on empty array', () => {
      const items: string[] = []
      const result = pickRandom(items)
      expect(result).toBeUndefined()
    })

    test('should work with different types', () => {
      // Numbers
      const numbers = [1, 2, 3, 4, 5]
      const numberResult = pickRandom(numbers)
      expect(numbers).toContain(numberResult)

      // Objects
      const objects = [{ id: 1 }, { id: 2 }, { id: 3 }]
      const objectResult = pickRandom(objects)
      expect(objects).toContain(objectResult)

      // Mixed types
      const mixed = [1, 'string', { key: 'value' }, null, true]
      const mixedResult = pickRandom(mixed)
      expect(mixed).toContain(mixedResult)
    })
  })
})
