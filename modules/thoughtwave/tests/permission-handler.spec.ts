import { type LineReader, type PermissionLogger, createPermissionHandler } from '../src/permission-handler.js'

// Log entry type for permission-related events
interface PermissionLogEntry {
  type: 'permission_request' | 'permission_granted' | 'permission_denied'
  timestamp: string
  tool: string
  scope?: 'once' | 'always'
  reason?: string
  input?: Record<string, unknown>
  decisionReason?: string
}

// Test double for PermissionLogger that captures log entries in memory
class InmemoryPermissionLogger implements PermissionLogger {
  readonly entries: PermissionLogEntry[] = []

  log(entry: unknown): void {
    this.entries.push(entry as PermissionLogEntry)
  }

  // Helper to check if any entry matches a type and scope
  hasPermissionGranted(scope: 'once' | 'always'): boolean {
    return this.entries.some(e => e.type === 'permission_granted' && e.scope === scope)
  }
}

// Test double for LineReader that returns pre-configured responses
class MockLineReader implements LineReader {
  private index = 0
  readonly questionCalls: string[] = []

  constructor(private readonly responses: (string | undefined)[]) {}

  async question(prompt: string): Promise<string | undefined> {
    this.questionCalls.push(prompt)
    return this.responses[this.index++]
  }

  close(): void {
    // No-op for test double
  }
}

const baseOptions = {
  toolUseID: 'test-tool-use-id',
  decisionReason: undefined,
  signal: new AbortController().signal,
}

describe('createPermissionHandler', () => {
  describe('read-only tools', () => {
    test('allows read-only tools without prompting', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader([])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Read', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(0)
    })
  })

  describe('write tools with allowWrites', () => {
    test('auto-allows write tools when allowWrites is true', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader([])
      const handler = createPermissionHandler(reader, logger, true)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(0)
    })
  })

  describe('permission prompting', () => {
    test('grants permission once when user answers "y"', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['y'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(1)
    })

    test('grants permission once when user answers "yes"', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['yes'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
    })

    test('grants permission always when user answers "a"', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['a'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(logger.hasPermissionGranted('always')).toBe(true)
    })

    test('denies permission when user answers "n"', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['n'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
    })

    test('denies permission when user answers "no"', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['no'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
    })

    test('is case insensitive', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['Y'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
    })

    test('handles whitespace in response', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['  y  '])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
    })

    test('accepts words starting with y as yes', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['yolo'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(logger.hasPermissionGranted('once')).toBe(true)
    })

    test('requires exact match for "always" to prevent accidental grants', async () => {
      const logger = new InmemoryPermissionLogger()
      // "abort" starts with 'a' but should NOT grant always permissions
      const reader = new MockLineReader(['abort', 'n'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
      expect(reader.questionCalls).toHaveLength(2)
      expect(logger.hasPermissionGranted('always')).toBe(false)
    })

    test('grants always permission for exact "always" match (case insensitive)', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['ALWAYS'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(logger.hasPermissionGranted('always')).toBe(true)
    })
  })

  describe('invalid input re-prompting', () => {
    test('re-prompts when user enters invalid input', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['maybe', 'y'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(2)
    })

    test('re-prompts multiple times for multiple invalid inputs', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['maybe', 'sure', 'ok', 'n'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
      expect(reader.questionCalls).toHaveLength(4)
    })

    test('re-prompts for empty input', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['', 'y'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(2)
    })

    test('re-prompts for whitespace-only input', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['   ', 'a'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(reader.questionCalls).toHaveLength(2)
    })

    test('accepts valid answer after invalid inputs', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['x', 'z', 'a'])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('allow')
      expect(logger.hasPermissionGranted('always')).toBe(true)
    })
  })

  describe('EOF handling', () => {
    test('denies permission when reader returns undefined', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader([undefined])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
      expect(result).toHaveProperty('message', 'Permission denied: input closed')
    })

    test('denies permission when reader returns undefined after invalid input', async () => {
      const logger = new InmemoryPermissionLogger()
      const reader = new MockLineReader(['maybe', undefined])
      const handler = createPermissionHandler(reader, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
      expect(result).toHaveProperty('message', 'Permission denied: input closed')
    })
  })

  describe('no reader (print mode)', () => {
    test('denies permission when no reader is available', async () => {
      const logger = new InmemoryPermissionLogger()
      const handler = createPermissionHandler(undefined, logger, false)

      const result = await handler('Edit', { file_path: '/test.txt' }, baseOptions)

      expect(result.behavior).toBe('deny')
      expect(result).toHaveProperty('message', expect.stringContaining('--allow-writes'))
    })
  })
})
