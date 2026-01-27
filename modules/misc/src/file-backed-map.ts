import fs from 'fs'

/**
 * A Map implementation that persists its data to a JSON file.
 *
 * This class provides a simple way to maintain a key-value store that survives
 * process restarts by automatically saving all changes to a file. Each mutation
 * operation (set, delete, clear) immediately writes the entire map to disk.
 *
 * **⚠️ WARNING: This is primarily intended for testing purposes and should NOT be
 * used in production environments.**
 *
 * Limitations:
 * - Does not handle concurrent updates to the same file from multiple instances
 * - Writes the entire map on every mutation (not scalable for large datasets)
 * - No file locking or atomic write guarantees
 * - No handling of file system errors beyond basic exceptions
 * - Keys and values must be JSON-serializable
 *
 * For production use cases, use a proper database.
 */
export class FileBackedMap<K, V> implements Map<K, V> {
  private readonly map

  constructor(private readonly file: string) {
    if (fs.existsSync(file)) {
      const obj = JSON.parse(fs.readFileSync(this.file, 'utf-8'))
      this.map = new Map<K, V>(Object.entries(obj) as [K, V][])
    } else {
      this.map = new Map<K, V>()
    }
  }

  private flush() {
    const obj = Object.fromEntries([...this.map.entries()])
    fs.writeFileSync(this.file, JSON.stringify(obj, null, 2))
  }

  clear(): void {
    this.map.clear()
    this.flush()
  }

  delete(key: K): boolean {
    const ret = this.map.delete(key)
    this.flush()
    return ret
  }

  set(key: K, value: V): this {
    this.map.set(key, value)
    this.flush()
    return this
  }

  forEach(
    callbackfn: (value: V, key: K, map: Map<K, V>) => void,
    thisArg?: any, // eslint-disable-line @typescript-eslint/no-explicit-any
  ): void {
    this.map.forEach(callbackfn, thisArg)
  }

  get(key: K): V | undefined {
    return this.map.get(key)
  }

  has(key: K): boolean {
    return this.map.has(key)
  }

  get size(): number {
    return this.map.size
  }

  entries(): MapIterator<[K, V]> {
    return this.map.entries()
  }

  keys(): MapIterator<K> {
    return this.map.keys()
  }

  values(): MapIterator<V> {
    return this.map.values()
  }

  [Symbol.iterator](): MapIterator<[K, V]> {
    return this.map.entries()
  }

  [Symbol.toStringTag]: string = 'Map'
}
