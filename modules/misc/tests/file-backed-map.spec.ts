import fs from 'fs'
import os from 'os'
import path from 'path'

import { sortBy } from '../src/arrays.js'
import { FileBackedMap } from '../src/file-backed-map.js'

describe('file-backed-map', () => {
  const toClear: string[] = []
  function createTempFile(): string {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-backed-map-test-'))
    const ret = path.join(tempDir, 'test-map.json')
    toClear.push(ret)
    return ret
  }

  afterEach(() => {
    for (const filePath of toClear) {
      const dir = path.dirname(filePath)
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
      if (fs.existsSync(dir)) {
        fs.rmdirSync(dir)
      }
    }
    toClear.length = 0
  })

  it('initializes with empty map', () => {
    const map = new FileBackedMap<string, number>(createTempFile())

    expect(map.size).toBe(0)
    expect(map.get('someKey')).toBeUndefined()
    expect(map.has('someKey')).toBe(false)
  })

  it('loads existing data from file on initialization', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key3', 'value3')

    const map = new FileBackedMap<string, string>(f)

    expect(map.size).toBe(3)
    expect(map.get('key1')).toBe('value1')
    expect(map.get('key2')).toBe('value2')
    expect(map.get('key3')).toBe('value3')
    expect(map.has('key1')).toBe(true)
    expect(map.has('nonexistent')).toBe(false)
  })

  it('persists deletion to file after delete operation', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key3', 'value3')

    expect(m0.delete('key2')).toBe(true)
    expect(m0.has('key2')).toBe(false)
    expect(m0.size).toBe(2)

    const m1 = new FileBackedMap<string, string>(f)
    expect(m1.has('key2')).toBe(false)
    expect(m1.size).toBe(2)
    expect(m1.get('key1')).toBe('value1')
    expect(m1.get('key3')).toBe('value3')
  })

  it('returns false when deleting non-existent key', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    expect(m0.delete('nonexistent')).toBe(false)

    const map = new FileBackedMap<string, string>(f)
    expect(map.size).toBe(2)
  })

  it('persists clear operation to file', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key3', 'value3')
    m0.clear()
    expect(m0.size).toBe(0)
    expect(m0.has('key1')).toBe(false)
    expect(m0.has('key2')).toBe(false)
    expect(m0.has('key3')).toBe(false)

    const m1 = new FileBackedMap<string, string>(f)
    expect(m1.size).toBe(0)
    expect(m1.has('key1')).toBe(false)
    expect(m1.has('key2')).toBe(false)
    expect(m1.has('key3')).toBe(false)
  })

  it('updates existing key value and persists to file', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key1', 'updated-value')

    const map = new FileBackedMap<string, string>(f)
    expect(map.get('key1')).toBe('updated-value')
    expect(map.size).toBe(2)
  })

  it('iterates over entries correctly using forEach', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('iv', 'A New Hope')
    m0.set('v', 'The Empire Strikes Back')
    m0.set('vi', 'Return of the Jedi')

    const map = new FileBackedMap<string, string>(f)
    const collected: Array<[string, string]> = []

    map.forEach((v, k) => {
      collected.push([k, v])
    })
    expect(sortBy(collected, at => at[0])).toEqual([
      ['iv', 'A New Hope'],
      ['v', 'The Empire Strikes Back'],
      ['vi', 'Return of the Jedi'],
    ])
  })

  it('provides correct iterators for keys, values, and entries', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key3', 'value3')

    const map = new FileBackedMap<string, string>(f)

    expect([...map.keys()]).toEqual(['key1', 'key2', 'key3'])
    expect([...map.values()]).toEqual(['value1', 'value2', 'value3'])
    expect([...map.entries()]).toEqual([
      ['key1', 'value1'],
      ['key2', 'value2'],
      ['key3', 'value3'],
    ])
  })

  it('supports Map iteration using Symbol.iterator', () => {
    const f = createTempFile()
    const m0 = new FileBackedMap<string, string>(f)
    m0.set('key1', 'value1')
    m0.set('key2', 'value2')
    m0.set('key3', 'value3')

    const map = new FileBackedMap<string, string>(f)
    expect([...map.entries()]).toEqual([
      ['key1', 'value1'],
      ['key2', 'value2'],
      ['key3', 'value3'],
    ])
  })

  it('set operation returns the map instance for chaining', () => {
    const f = createTempFile()
    const map = new FileBackedMap<string, string>(f)
    map.set('key1', 'value1').set('key2', 'value2').set('key3', 'value3')

    expect(map.size).toBe(3)
    expect(map.get('key1')).toBe('value1')
    expect(map.get('key2')).toBe('value2')
    expect(map.get('key3')).toBe('value3')
  })
})
