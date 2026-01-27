import { mapIncrement } from './maps.js'

type SortFunction<T> = (t: T) => string | number

export function sortBy<T>(input: readonly T[], primaryKey: SortFunction<T>, ...secondaryKeys: SortFunction<T>[]): T[]
export function sortBy<T>(
  input: IterableIterator<T>,
  primaryKey: SortFunction<T>,
  ...secondaryKeys: SortFunction<T>[]
): T[]
export function sortBy<T>(
  input: IterableIterator<T> | readonly T[],
  primaryKey: SortFunction<T>,
  ...secondaryKeys: SortFunction<T>[]
): T[] {
  return [...input].sort((a, b) => {
    let n = comp(a, b, primaryKey)
    if (n !== 0) {
      return n
    }

    for (const f of secondaryKeys) {
      n = comp(a, b, f)
      if (n !== 0) {
        return n
      }
    }

    return 0
  })
}

function comp<T>(a: T, b: T, key: SortFunction<T>): number {
  const ak = key(a)
  const bk = key(b)

  if (typeof ak === 'string' && typeof bk === 'string') {
    return ak.localeCompare(bk)
  }

  if (typeof ak === 'number' && typeof bk === 'number') {
    return ak - bk
  }

  throw new Error(`Cannot compare ${ak} and ${bk}`)
}

export function findDups<T, K extends number | symbol | string>(
  input: ArrayLike<T> | Iterable<T>,
  key: (item: T) => K,
): T[] {
  const counts = new Map<K, number>()
  const collidingKeys = new Set<K>()
  const pairs: [T, K][] = []
  for (const item of Array.from(input)) {
    const k = key(item)
    pairs.push([item, k])
    const n = mapIncrement(counts, k, 1)
    if (n > 1) {
      collidingKeys.add(k)
    }
  }

  const ret: T[] = []
  for (const [item, k] of pairs) {
    if (collidingKeys.has(k)) {
      ret.push(item)
    }
  }

  return ret
}

export function uniqueBy<T, K>(input: ArrayLike<T> | Iterable<T>, key: (item: T) => K): T[] {
  const seen = new Set<K>()
  return Array.from(input).filter(item => {
    const k = key(item)
    if (seen.has(k)) {
      return false
    }
    seen.add(k)
    return true
  })
}

export function uniqueByOrThrow<T, K>(input: ArrayLike<T> | Iterable<T>, key: (item: T) => K): T[] {
  const seen = new Set<K>()
  return Array.from(input).filter(item => {
    const k = key(item)
    if (seen.has(k)) {
      throw new Error(`duplicate entry: ${k}`)
    }
    seen.add(k)
    return true
  })
}

// TODO(imaman): change return type to Partial<Record<K, T[]>>? I tried it breifly but it causes usability problems
// when doing Object.entries() on it - the v type is possibly undefined
export function groupBy<T, K extends number | symbol | string>(
  input: ArrayLike<T> | Iterable<T>,
  key: (item: T) => K,
): Record<K, T[]> {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  const ret: Record<K, T[]> = {} as Record<K, T[]>

  for (const item of Array.from(input)) {
    const k = key(item)
    let arr = ret[k]
    if (!arr) {
      arr = new Array<T>()
      ret[k] = arr
    }

    arr.push(item)
  }

  return ret
}

export function partitionBySize<T>(input: ArrayLike<T> | Iterable<T>, size: number): T[][] {
  if (size <= 0) {
    throw new Error('Partition size must be greater than 0')
  }

  const asArray = Array.from(input)

  const result: T[][] = []
  for (let i = 0; i < asArray.length; i += size) {
    result.push(asArray.slice(i, i + size))
  }

  return result
}

export function shuffle<T>(input: ArrayLike<T> | Iterable<T>): T[] {
  const copy = Array.from(input)
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function pickRandom<T>(items: T[]): T | undefined {
  return items.length === 0 ? undefined : items[Math.floor(Math.random() * items.length)]
}
