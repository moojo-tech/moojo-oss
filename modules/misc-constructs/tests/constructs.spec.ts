import fs from 'fs'
import util from 'util'

import { catchMe, catchMeAsync, errorLike, failMe, shouldNeverHappen, switchOn } from '../src/constructs.js'

describe('constructs', () => {
  describe('shouldNeverHappen', () => {
    test('can be called from sites which can never be executed', () => {
      // This is a very partial test. It should be complemented by a sad-path test which verifies that it cannot be
      // placed in sites which can be executed. Harder to write such a test.
      const f: () => 'A' | 'B' = () => 'A'

      const v = f()
      // Just to avoid a "no-assetions-in-test" lint error.
      expect(v).toBeTruthy()

      if (v === 'A') {
        return
      }
      if (v === 'B') {
        return
      }
      shouldNeverHappen(v)
    })
  })

  describe('switchOn', () => {
    const aOrB = (x: 'a' | 'b') => x

    test('invokes one of the case functions based on the value passed in', () => {
      expect(switchOn(aOrB('a'), { a: () => 100, b: () => 200 })).toEqual(100)
      expect(switchOn(aOrB('b'), { a: () => 100, b: () => 200 })).toEqual(200)
    })
    test('correctly deduces the return type', () => {
      const n = switchOn(aOrB('a'), { a: () => 100, b: () => 200 })
      const nn: number = n
      expect(nn).toEqual(100)
    })
    test('correctly deduces the return type of booleansß', () => {
      const b = switchOn(aOrB('b'), { a: () => true, b: () => false })
      const bb: boolean = b
      expect(bb).toBe(false)
    })
  })
  describe('failMe()', () => {
    test('throws an error when called', () => {
      expect(() => failMe()).toThrow('This expression must never be evaluated')
    })

    describe('when used in disjunction has the same return type as the left-hand side', () => {
      test('when the left-hand side is non-nullable', () => {
        const f: (x: number) => Date = (x: number) => new Date(x)
        const a: Date = f(900) ?? failMe()
        expect(a.getTime()).toEqual(900)
      })
      test('when the left-hand side is inferred non-nullable', () => {
        const f: (x: number) => Date = (x: number) => new Date(x)
        const b = f(800) ?? failMe()
        expect(b.getTime()).toEqual(800)
      })
      test('when the left-hand side is nullable', () => {
        const f: (x: number) => Date | undefined = (x: number) => (x >= 0 ? new Date(x) : undefined)
        const a: Date = f(900) ?? failMe()
        expect(a.getTime()).toEqual(900)
      })
      test('when the left-hand side is inferred nullable', () => {
        const f: (x: number) => Date | undefined = (x: number) => (x >= 0 ? new Date(x) : undefined)
        const b = f(800) ?? failMe()
        expect(b.getTime()).toEqual(800)
      })
    })
  })
  describe('errorLike', () => {
    test('returns an object with a .message property of type string if the input has one', () => {
      const output = errorLike({ message: 'foo' } as unknown)
      expect(output).toEqual({ message: 'foo' })
    })
    test('returns an object with a .stack property of type string if the input has one', () => {
      const output = errorLike({ stack: 'goo' } as unknown)
      expect(output).toEqual({ stack: 'goo' })
    })
    test('the error can be undefined', () => {
      expect(errorLike(undefined)).toEqual({})
      expect(errorLike(undefined, 'blah blah')).toEqual({ message: 'blah blah' })
    })
    test('returns an object with an undefined .stack property if the input has a non-string .stack', () => {
      expect(errorLike({ stack: 5 })).toEqual({ stack: undefined })
      expect(errorLike({ stack: new Date(3) })).toEqual({ stack: undefined })
      expect(errorLike({ stack: { something: 'blah' } })).toEqual({ stack: undefined })
    })
    test('returns an object with an undefined .message property if the input has a non-string .message', () => {
      expect(errorLike({ message: 5 })).toEqual({ message: undefined })
      expect(errorLike({ message: new Date(3) })).toEqual({ message: undefined })
      expect(errorLike({ message: { something: 'blah' } })).toEqual({ message: undefined })
    })
  })
  describe('catchMe', () => {
    test('provides the return value as .data (and sets postmortem to be undefined) in successful execution', () => {
      expect(catchMe(() => 'abc')).toEqual({
        success: true,
        postmortem: undefined,
        data: 'abc',
      })
    })
    test('should expose attribures of the caught error, and the caught error itself', () => {
      expect(catchMe(() => JSON.parse('{"foo": missing_quotes}'))).toEqual({
        success: false,
        error: expect.any(SyntaxError),
        postmortem: {
          message: `Unexpected token 'm', "{"foo": missing_qu"... is not valid JSON`,
          stack: expect.stringMatching(/SyntaxError.*/),
        },
      })
    })
    test('postmortem can be an empty object', () => {
      expect(
        catchMe(() => {
          throw 4
        }).postmortem,
      ).toEqual({})
      expect(
        catchMe(() => {
          throw 'abc'
        }).postmortem,
      ).toEqual({})
      expect(
        catchMe(() => {
          throw undefined
        }).postmortem,
      ).toEqual({})
      expect(
        catchMe(() => {
          throw null
        }).postmortem,
      ).toEqual({})
    })
    test('syserr', () => {
      expect(catchMe(() => fs.readFileSync('this-file-does-not-exist'))).toMatchObject({
        success: false,
        postmortem: {
          code: 'ENOENT',
          errno: -2,
          message: "ENOENT: no such file or directory, open 'this-file-does-not-exist'",
          path: 'this-file-does-not-exist',
          stack: expect.stringMatching(/Error: ENOENT: no such file or directory, open 'this-file-does-not-exist'/),
          syscall: 'open',
        },
      })
    })
  })
  describe('catchMeAsync', () => {
    test('provides the return value as .data (and sets postmortem to be undefined) in successful execution', async () => {
      expect(await catchMeAsync(async () => 'abc')).toEqual({
        success: true,
        postmortem: undefined,
        data: 'abc',
      })
    })
    test('should expose attribures of the caught error, and the caught error itself', async () => {
      expect(await catchMeAsync(async () => JSON.parse('{"foo": missing_quotes}'))).toEqual({
        success: false,
        error: expect.any(SyntaxError),
        postmortem: {
          message: `Unexpected token 'm', "{"foo": missing_qu"... is not valid JSON`,
          stack: expect.stringMatching(/SyntaxError.*/),
        },
      })
    })
    test('syserr', async () => {
      expect(await catchMeAsync(() => util.promisify(fs.readFile)('this-file-does-not-exist'))).toMatchObject({
        success: false,
        postmortem: {
          code: 'ENOENT',
          errno: -2,
          message: "ENOENT: no such file or directory, open 'this-file-does-not-exist'",
          path: 'this-file-does-not-exist',
          stack: expect.stringMatching(/Error: ENOENT: no such file or directory, open 'this-file-does-not-exist'/),
          syscall: 'open',
        },
      })
    })
  })
})
