import { Sets } from '../src/sets.js'

describe('Sets', () => {
  describe('diff', () => {
    test('should return the difference between two sets', () => {
      const setA = new Set([1, 2, 3, 4, 5])
      const setB = new Set([3, 4, 5, 6, 7])

      expect(Sets.diff(setA, setB)).toEqual(new Set([1, 2]))
    })
    test('should work with sets of strings', () => {
      const setA = new Set(['a', 'b', 'c', 'd'])
      const setB = new Set(['c', 'd', 'e', 'f'])

      expect(Sets.diff(setA, setB)).toEqual(new Set(['a', 'b']))
    })
    test('should return an empty set if all elements are in both sets', () => {
      const setA = new Set([1, 2, 3])
      const setB = new Set([1, 2, 3])

      expect(Sets.diff(setA, setB)).toEqual(new Set())
    })
    test('should return the first set if the second set is empty', () => {
      const setA = new Set([1, 2, 3])
      const setB = new Set()

      expect(Sets.diff(setA, setB)).toEqual(setA)
    })
    test('should return an empty set if the first set is empty', () => {
      const setA = new Set()
      const setB = new Set([1, 2, 3])

      expect(Sets.diff(setA, setB)).toEqual(new Set())
    })
  })

  describe('symmetricDiff', () => {
    test('should return elements that are in either set but not in both', () => {
      const setA = new Set([1, 2, 3, 4, 5])
      const setB = new Set([3, 4, 5, 6, 7])

      expect(Sets.symmetricDiff(setA, setB)).toEqual(new Set([1, 2, 6, 7]))
    })

    test('should work with sets of strings', () => {
      const setA = new Set(['a', 'b', 'c'])
      const setB = new Set(['c', 'd', 'e'])

      expect(Sets.symmetricDiff(setA, setB)).toEqual(new Set(['a', 'b', 'd', 'e']))
    })

    test('should return an empty set if both sets are identical', () => {
      const setA = new Set([1, 2, 3])
      const setB = new Set([1, 2, 3])

      expect(Sets.symmetricDiff(setA, setB)).toEqual(new Set())
    })
  })

  describe('union', () => {
    test('should return all unique elements from both sets', () => {
      const setA = new Set([1, 2, 3])
      const setB = new Set([3, 4, 5])

      expect(Sets.union(setA, setB)).toEqual(new Set([1, 2, 3, 4, 5]))
    })

    test('should work with sets of strings', () => {
      const setA = new Set(['a', 'b', 'c'])
      const setB = new Set(['c', 'd', 'e'])

      expect(Sets.union(setA, setB)).toEqual(new Set(['a', 'b', 'c', 'd', 'e']))
    })

    test('should return the union when one set is empty', () => {
      const setA = new Set([1, 2, 3])
      const setB = new Set()

      expect(Sets.union(setA, setB)).toEqual(new Set([1, 2, 3]))
    })
  })
})
