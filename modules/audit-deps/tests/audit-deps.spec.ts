import type { FolderifyRecipe } from '@moojo/misc-fs'
import { folderify, slurpDir } from '@moojo/misc-fs'

import { auditDeps } from '../src/audit-deps.js'
import { findViolations } from '../src/find-violations.js'

describe('track-deps', () => {
  let lines: string[] = []
  const getOutput = () => [...lines]
  const run = async (recipe: FolderifyRecipe, doFix = false, useJson = false, enableJsImports = false) => {
    lines = []
    return await auditDeps(await folderify(recipe), s => lines.push(...s.split('\n')), [], {
      doFix,
      useJson,
      enableJsImports,
      resolveFromNpm: false,
    })
  }
  const runFindViolations = async (recipe: FolderifyRecipe, enableJsImports: boolean = false) => {
    const dir = await folderify(recipe)
    const { violations } = await findViolations(dir, { enableJsImports })
    return { results: violations, dir }
  }

  const runFix = async (recipe: FolderifyRecipe, enableJsImports: boolean = false) => {
    const dir = await folderify(recipe)
    await auditDeps(dir, s => lines.push(...s.split('\n')), [], {
      doFix: true,
      useJson: true,
      enableJsImports,
      resolveFromNpm: false,
    })

    const slurpped = await slurpDir(dir)
    const parsed = Object.fromEntries(
      Object.entries(slurpped).map(([k, v]) => [k, k.endsWith('.json') ? JSON.parse(v) : v.trim()]),
    )

    return parsed
  }

  describe('detection', () => {
    test('returns "error" if it finds a missing dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        'modules/a/src/foo.ts': [
          `import * as libA from 'lib-a'`,
          `import * as libB from 'lib-b'`,
          ``,
          `export function foo(n: number) { return libA.process(libB.process(n)) }`,
        ].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'lib-b',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/foo.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/foo.ts',
        },
      ])
      expect(await run(recipe, false, false)).toEqual('err')
      expect(getOutput()).toEqual([
        '📢 Dependency Audit Complete 📢',
        '',
        'Found 1 issue requiring fixes:',
        '',
        '1. Missing Dependency:',
        '   • In File: modules/a/package.json',
        '   • Dependency: lib-b',
        '   • This dependency is imported by modules/a/src/foo.ts',
        '',
        '',
        '👉 To automatically fix these issues, run:',
        'yarn deps:fix',
        '',
      ])
      expect(
        await run({
          ...recipe,
          'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0', 'lib-b': '1.0.0' } },
        }),
      ).toEqual('success')
      expect(getOutput()).toEqual([])
    })
    test('detects a missing dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`export function a() {}`].join('\n'),
        'modules/a/tests/a.spec.ts': [`import foo from 'foo'`, `// No test here`].join('\n'),
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'foo',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/tests/a.spec.ts`,
          isDev: true,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'tests/a.spec.ts',
        },
      ])
      expect(
        await runFindViolations({
          ...recipe,
          'modules/a/package.json': { name: 'a', devDependencies: { foo: '1.0.0' } },
        }),
      ).toMatchObject({ results: [] })
    })
    test.skip('when a package is only used in test files, it should be moved from dependencies to devDependencies', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { foo: '1.0.0' } },
        'modules/a/src/a.ts': `export function a() {}`,
        'modules/a/tests/a.spec.ts': `import foo from 'foo'`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'obsolete',
          dep: 'foo',
          dir: `${dir}/modules/a`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
        {
          tag: 'missing',
          dep: 'foo',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/tests/a.spec.ts`,
          isDev: true,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'tests/a.spec.ts',
        },
      ])
    })
    test('detects a missing dependency in a tsx file', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.tsx': `import {Kramer} from 'seinfeld'; export const MyWidget = () => <></>`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'seinfeld',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/a.tsx`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/a.tsx',
        },
      ])
    })
    test('correctly detects the package name of the missing dependency when the import includes a path', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': `import {Kramer} from 'seinfeld/characters';`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'seinfeld',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/a.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/a.ts',
        },
      ])
    })
    test('detects an obsolete dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', devDependencies: { foo: '1.0.0' } },
        'modules/a/src/a.ts': `export function a() {}`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'obsolete',
          dep: 'foo',
          isDev: true,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
      expect(
        await runFindViolations({
          ...recipe,
          'modules/a/package.json': { name: 'a', devDependencies: {} },
        }),
      ).toMatchObject({ results: [] })
    })
    test('detects a missing dependency from export * from statement', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        'modules/a/src/foo.ts': [`export * from 'lib-a'`, `export * from 'lib-b'`].join('\n'),
        'modules/a/tests/foo.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'lib-b',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/foo.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/foo.ts',
        },
      ])
    })
    test('detects a missing dependency from export { x } from statement', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/foo.ts': `export { something } from 'external-lib'`,
        'modules/a/tests/foo.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'external-lib',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/foo.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/foo.ts',
        },
      ])
    })
    test('treats export type * from as a dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/foo.ts': `export type * from 'type-lib'`,
        'modules/a/tests/foo.spec.ts': `// No test here`,
        'modules/b/package.json': { name: 'b', devDependencies: { 'type-lib': '2.0.0' } },
        'modules/b/tests/b.spec.ts': `import type { T } from 'type-lib'`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'missing',
          dep: 'type-lib',
          dir: `${dir}/modules/a`,
          file: `${dir}/modules/a/src/foo.ts`,
          isDev: true,
          packageJsonPath: `${dir}/modules/a/package.json`,
          pathInModule: 'src/foo.ts',
        },
      ])
    })
    test('does not mark dependency as obsolete when used via export from', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        'modules/a/src/foo.ts': `export * from 'lib-a'`,
        'modules/a/tests/foo.spec.ts': `// No test here`,
      }
      const { results } = await runFindViolations(recipe)
      expect(results).toEqual([])
    })
    test('returns "error" if it finds an obsolete runtime dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0', 'lib-b': '1.0.0' } },
        'modules/a/src/foo.ts': [
          `import * as libA from 'lib-a'`,
          ``,
          `export function foo(n: number) { return libA.process(n) }`,
        ].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
      }
      expect(await run(recipe, false, true)).toEqual('err')
      expect(getOutput()).toEqual([
        '[',
        '  {',
        '    "tag": "obsolete",',
        expect.stringMatching(/ {4}"dir": ".*\/modules\/a",/),
        expect.stringMatching(/ {4}"packageJsonPath": ".*\/modules\/a\/package.json\",/),
        '    "dep": "lib-b",',
        '    "isDev": false',
        '  }',
        ']',
      ])
      expect(await run(recipe, false, false)).toEqual('err')
      expect(getOutput()).toEqual([
        '📢 Dependency Audit Complete 📢',
        '',
        'Found 1 issue requiring fixes:',
        '',
        '1. Obsolete Dependency:',
        '   • In File: modules/a/package.json',
        '   • Dependency: lib-b',
        '   • This dependency is listed but not imported by your code',
        '',
        '',
        '👉 To automatically fix these issues, run:',
        'yarn deps:fix',
        '',
      ])
      expect(
        await run({
          ...recipe,
          'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        }),
      ).toEqual('success')
      expect(getOutput()).toEqual([])
    })
    test('returns "error" if it finds a self import by package name', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/foo.ts': [
          `// the quick`,
          `// brown fox`,
          `import * as a from 'a'`,
          `export function foo(n: number) { return n < 0 ? 0 : a.boo(n) }`,
        ].join('\n'),
        'modules/a/src/boo.ts': [`export function boo(n) { return n*n }`].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          file: `${dir}/modules/a/src/foo.ts`,
          span: {
            filePath: `${dir}/modules/a/src/foo.ts`,
            fromPos: 45,
            toPos: 48,
            from: { line: 2, character: 19 },
            to: { line: 2, character: 22 },
          },
          imported: 'a',
          module: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
          tag: 'selfImport',
        },
      ])
      expect(await run(recipe, false, false)).toEqual('err')
      expect(getOutput()).toEqual([
        '📢 Dependency Audit Complete 📢',
        '',
        'Found 1 issue requiring fixes:',
        '',
        '1. Self Import:',
        '   • Location: modules/a/src/foo.ts:3:20',
        '   • This file imports its own package (a) which blocks compilation due to output file location conflicts',
        '',
        '',
        '👉 To automatically fix these issues, run:',
        'yarn deps:fix',
        '',
      ])
      expect(
        await run({
          ...recipe,
          'modules/a/src/foo.ts': [
            `import {boo} from './boo'`,
            `export function foo(n: number) { return n < 0 ? 0 : a.boo(n) }`,
          ].join('\n'),
        }),
      ).toEqual('success')
    })
    test('detects a self import in a deeply nested file', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/pq/rs/tu/vw/foo.ts': [`import {boo} from 'a'`, `export function nothing() {}`].join('\n'),
        'modules/a/src/pq/rs/tu/xy/boo.ts': 'export const boo = 5',
        'modules/a/tests/foo.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'selfImport',
          file: `${dir}/modules/a/src/pq/rs/tu/vw/foo.ts`,
          span: {
            filePath: `${dir}/modules/a/src/pq/rs/tu/vw/foo.ts`,
            from: { character: 18, line: 0 },
            to: { character: 21, line: 0 },
            fromPos: 18,
            toPos: 21,
          },
          imported: 'a',
          module: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
      expect(
        await runFindViolations({
          ...recipe,
          'modules/a/src/pq/rs/tu/vw/foo.ts': [`import {boo} from '../xy/boo'`, `export function nothing() {}`].join(
            '\n',
          ),
        }),
      ).toMatchObject({ results: [] })
    })
    test('detects a self import in a tsx file', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.tsx': `import {Kramer} from 'a'; export const MyWidget = () => <></>`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'selfImport',
          file: `${dir}/modules/a/src/a.tsx`,
          span: {
            filePath: `${dir}/modules/a/src/a.tsx`,
            from: { character: 21, line: 0 },
            to: { character: 24, line: 0 },
            fromPos: 21,
            toPos: 24,
          },
          imported: 'a',
          module: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('returns "error" if it finds a deep import', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { b: '1.0.0' } },
        'modules/a/src/a.ts': [
          `import {b} from 'b/src/b'`,
          `export function a(n: number) { return n < 0 ? 0 : b(n) }`,
        ].join('\n'),
        'modules/a/tests/a.spec.ts': [`// No test here`].join('\n'),
        'modules/b/package.json': { name: 'b', dependencies: {} },
        'modules/b/src/b.ts': [`export function b(n) { return -n }`].join('\n'),
        'modules/b/tests/b.spec.ts': [`// No test here`].join('\n'),
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          file: `${dir}/modules/a/src/a.ts`,
          importedPath: 'b/src/b',
          span: {
            filePath: `${dir}/modules/a/src/a.ts`,
            from: { line: 0, character: 16 },
            to: { line: 0, character: 25 },
            fromPos: 16,
            toPos: 25,
          },
          packageJsonPath: `${dir}/modules/a/package.json`,
          tag: 'deepImport',
        },
      ])
      expect(await run(recipe, false, false)).toEqual('err')
      expect(getOutput()).toEqual([
        '📢 Dependency Audit Complete 📢',
        '',
        'Found 1 issue requiring fixes:',
        '',
        '1. Deep Import:',
        '   • Location: modules/a/src/a.ts:1:17',
        '   • Import: b/src/b',
        '   • This import creates an implicit dependency not declared in package.json, which compromises the correctness of bundling/compilation.',
        '',
        '',
        '👉 To automatically fix these issues, run:',
        'yarn deps:fix',
        '',
      ])
      expect(
        await run({
          ...recipe,
          'modules/a/src/a.ts': [
            `import {b} from 'b'`,
            `export function foo(n: number) { return n < 0 ? 0 : b(n) }`,
          ].join('\n'),
        }),
      ).toEqual('success')
    })
    test('returns "error" if it finds an import by path of another package in the repo, which is listed as a dep', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/qqq/package.json': { name: 'qqq', dependencies: { rrr: '1.0.0' } },
        'modules/qqq/src/qqq.ts': `import {b} from '../../rrr'`,
        'modules/rrr/package.json': { name: 'rrr', dependencies: {} },
        'modules/rrr/src/rrr.ts': '// whatever',
      }
      const { results } = await runFindViolations(recipe)
      expect(results).toMatchObject([
        { tag: 'obsolete', dep: 'rrr', isDev: false },
        { tag: 'deepImport', importedPath: '../../rrr' },
      ])
    })
    test('returns "error" if it finds an import by path of another package in the repo (which is not listed as a dep)', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/qqq/package.json': { name: 'qqq', dependencies: {} },
        'modules/qqq/src/qqq.ts': `import {b} from '../../rrr'`,
        'modules/rrr/package.json': { name: 'rrr', dependencies: {} },
        'modules/rrr/src/rrr.ts': '// whatever',
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'deepImport',
          importedPath: '../../rrr',
          file: `${dir}/modules/qqq/src/qqq.ts`,
          span: {
            filePath: `${dir}/modules/qqq/src/qqq.ts`,
            from: { character: 16, line: 0 },
            to: { character: 27, line: 0 },
            fromPos: 16,
            toPos: 27,
          },
          packageJsonPath: `${dir}/modules/qqq/package.json`,
        },
      ])
    })
  })
  describe('edge cases', () => {
    test('errors if obsolete in dev', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: { qqq: '1.0.0', rrr: '1.0.0' },
          devDependencies: { rrr: '1.0.0' },
        },
        'modules/a/src/a.ts': `import {q} from 'qqq'; import {r} from 'rrr';`,
        'modules/a/tests/a.spec.ts': `// whatever`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'obsolete',
          dep: 'rrr',
          isDev: true,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('errors if an obsolete runtime dependency is found', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: { rrr: '1.0.0' },
          devDependencies: { qqq: '1.0.0', rrr: '1.0.0' },
        },
        'modules/a/src/a.ts': `// whatever`,
        'modules/a/tests/a.spec.ts': `import {q} from 'qqq'; import {r} from 'rrr'; export const a = 5`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'obsolete',
          dep: 'rrr',
          isDev: false,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })

    test('if a dep is used only by prod but listed under devDependnecies it should be listed under dependencies', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {}, devDependencies: { TESB: '1.0.0' } },
        'modules/a/src/a.ts': `import {Yoda} from 'TESB'; export const a = 5`,
        'modules/a/tests/a.spec.ts': `// whatever`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toMatchObject([
        {
          tag: 'missing',
          dep: 'TESB',
          file: `${dir}/modules/a/src/a.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
        {
          tag: 'obsolete',
          dep: 'TESB',
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('if a dep is used by prod and tests but listed under devDependnecies it should be moved to dependencies', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {}, devDependencies: { TESB: '1.0.0' } },
        'modules/a/src/a.ts': `import {Yoda} from 'TESB'`,
        'modules/a/tests/a.spec.ts': `import {Yoda} from 'TESB'`,
      }
      const { results } = await runFindViolations(recipe)
      expect(results).toMatchObject([
        { tag: 'missing', dep: 'TESB', isDev: false },
        { tag: 'obsolete', dep: 'TESB', isDev: true },
      ])
    })
    test('if a dep is used by both prod and tests, it should be listed under dependencies', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {}, devDependencies: {} },
        'modules/a/src/a.ts': `import {Yoda} from 'TESB'; export const a = 5`,
        'modules/a/tests/a.spec.ts': `import {Yoda} from 'TESB'; export const b = 6`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toMatchObject([
        {
          tag: 'missing',
          dep: 'TESB',
          file: `${dir}/modules/a/src/a.ts`,
          isDev: false,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('deps in the allow list are not reported as obsolete deps', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: {},
          devDependencies: { ppp: '1.0.0', qqq: '1.0.0', rrr: '1.0.0' },
          allowedStaleDeps: ['ppp', 'rrr'],
        },
        'modules/a/src/a.ts': `export const a = 5`,
        'modules/a/tests/a.spec.ts': `export const b = 6`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        {
          tag: 'obsolete',
          dep: 'qqq',
          isDev: true,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('detects dependency misplacement when package used only in test files', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: { elliptic: '6.6.1' },
          devDependencies: { '@types/elliptic': '^6.4.18' },
        },
        'modules/a/src/a.ts': `// nothing here`,
        'modules/a/tests/a.spec.ts': `import EC from 'elliptic';`,
      }
      const { dir, results } = await runFindViolations(recipe)
      expect(results).toEqual([
        // elliptic is missing in devDependencies
        {
          tag: 'missing',
          dep: 'elliptic',
          isDev: true,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
          file: `${dir}/modules/a/tests/a.spec.ts`,
          pathInModule: `tests/a.spec.ts`,
        },
        // elliptic is obsolete in dependencies
        {
          tag: 'obsolete',
          dep: 'elliptic',
          isDev: false,
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
    test('when a package is listed under dependencies, it satisfies both regular and type-only imports', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { '@moojo/endpoints': '1.0.0' } },
        'modules/a/src/a1.ts': `import { endpointDeclaration } from '@moojo/endpoints'`,
        'modules/a/src/a2.ts': `import type { ServiceDeclaration } from '@moojo/endpoints'`,
      }
      const { results } = await runFindViolations(recipe)
      expect(results).toEqual([])
    })
    test('correctly applies a fix which moves a runtime dependency into a dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: {
            '@aws-sdk/client-s3': '3.709.0',
            '@moojo/aws-testkit': '1.0.0',
            '@moojo/bucket-store': '1.0.0',
          },
        },
        'modules/a/src/a1.ts': [
          `import type { S3ClientConfig } from '@aws-sdk/client-s3'`,
          `import { S3 } from '@aws-sdk/client-s3'`,
          `import type * as AwsTestkit from '@moojo/aws-testkit'`,
          `import type { BucketStore } from '@moojo/bucket-store'`,
          `import { createS3BucketStore, QualifiedBucketName } from '@moojo/bucket-store'`,
        ].join('\n'),
      }
      const { results } = await runFindViolations(recipe)
      expect(results).toMatchObject([
        { tag: 'missing', dep: '@moojo/aws-testkit' },
        { tag: 'obsolete', dep: '@moojo/aws-testkit' },
      ])

      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': {
          name: 'a',
          dependencies: {
            '@aws-sdk/client-s3': '3.709.0',
            '@moojo/bucket-store': '1.0.0',
          },
          devDependencies: { '@moojo/aws-testkit': '1.0.0' },
        },
      })
    })
  })
  describe('@types/', () => {
    test('should not mark @types packages as obsolete when their runtime package is used', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: { express: '4.17.1' },
          devDependencies: { '@types/express': '4.17.13' },
        },
        'modules/a/src/a.ts': `import express from 'express'; export const app = express();`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      const { results } = await runFindViolations(recipe)
      // Should not report @types/express as obsolete since express is used
      expect(results).toEqual([])

      // Control case: Should still report other unused @types
      const recipeWithUnusedTypes = {
        ...recipe,
        'modules/a/package.json': {
          name: 'a',
          dependencies: { express: '4.17.1' },
          devDependencies: { '@types/express': '4.17.13', '@types/lodash': '4.14.182' },
        },
      }
      const { dir, results: controlResults } = await runFindViolations(recipeWithUnusedTypes)
      expect(controlResults).toEqual([
        {
          tag: 'obsolete',
          isDev: true,
          dep: '@types/lodash',
          dir: `${dir}/modules/a`,
          packageJsonPath: `${dir}/modules/a/package.json`,
        },
      ])
    })
  })
  describe('fixing', () => {
    test('adds a missing dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        'modules/a/src/foo.ts': [
          `import * as libA from 'lib-a'`,
          `import * as libB from 'lib-b'`,
          ``,
          `export function foo(n: number) { return libA.process(libB.process(n)) }`,
        ].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
        'modules/z/package.json': { name: 'z', dependencies: { 'lib-b': '3.4.8' } },
        'modules/z/src/z.ts': "import * as libB from 'lib-b'",
        'modules/z/tests/z.spec.ts': '// No test here',
      }

      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0', 'lib-b': '3.4.8' } },
      })
    })
    test('when adding a missing dep on an in-repo package, always uses 1.0.0', async () => {
      // Verifies that internal package detection works based on inRepoPackageNames,
      // not prefix matching. The @acme/ prefix is intentionally different from @moojo/.
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
        'modules/a/src/foo.ts': [
          `import * as libA from 'lib-a'`,
          `import * as libB from '@acme/lib-b'`,
          ``,
          `export function foo(n: number) { return libA.process(libB.process(n)) }`,
        ].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
        'modules/lib-b/package.json': { name: '@acme/lib-b', dependencies: {} },
        'modules/lib-b/src/index.ts': 'export function process(n: number) { return n * 2 }',
      }

      expect(await runFix(recipe)).toEqual({
        ...recipe,
        // Version should be 1.0.0 because @acme/lib-b is detected as an internal package
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0', '@acme/lib-b': '1.0.0' } },
      })
    })
    test('when a dep is added to dependencies it is removed from devDependencies', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': {
          name: 'a',
          dependencies: { 'lib-a': '1.0.0' },
          devDependencies: { 'lib-b': '3.4.8' },
        },
        'modules/a/src/a.ts': `import * as libA from 'lib-a'; import * as libB from 'lib-b'; export const a = 3`,
        'modules/a/tests/a.spec.ts': `import * as libB from 'lib-b`,
      }

      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': {
          name: 'a',
          dependencies: { 'lib-a': '1.0.0', 'lib-b': '3.4.8' },
          devDependencies: {},
        },
      })
    })
    test('adds a missing dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`export function a() {}`].join('\n'),
        'modules/a/tests/a.spec.ts': [`import foo from 'foo'`, `// No test here`].join('\n'),
        'modules/z/package.json': { name: 'z', dependencies: { foo: '3.4.8' } },
        'modules/z/src/z.ts': "import {bar} from 'foo'; export function z() {}",
        'modules/z/tests/z.spec.ts': '// No test here',
      }
      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': { name: 'a', dependencies: {}, devDependencies: { foo: '3.4.8' } },
      })
    })
    test('removes an obsolete dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0', 'lib-b': '1.0.0' } },
        'modules/a/src/foo.ts': [
          `import * as libA from 'lib-a'`,
          ``,
          `export function foo(n: number) { return libA.process(n) }`,
        ].join('\n'),
        'modules/a/tests/foo.spec.ts': [`// No test here`].join('\n'),
      }
      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': { name: 'a', dependencies: { 'lib-a': '1.0.0' } },
      })
    })
    test('removes an obsolete dev dependency', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', devDependencies: { foo: '1.0.0' } },
        'modules/a/src/a.ts': `export function a() {}`,
        'modules/a/tests/a.spec.ts': `// No test here`,
      }
      expect(await runFix(recipe)).toEqual({
        ...recipe,
        'modules/a/package.json': { name: 'a', devDependencies: {} },
      })
    })
    describe('import type', () => {
      // TODO(imaman): make it unallowed
      test('allows an import type package to be listed under dependencies', async () => {
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: { '@moojo/endpoints': '1.0.0' } },
          'modules/a/src/a.ts': `import type { ServiceDeclaration } from '@moojo/endpoints'`,
          'modules/a/tests/a.spec.ts': `// No test here`,
        }
        const { dir, results } = await runFindViolations(recipe)
        expect(results).toEqual([
          {
            dep: '@moojo/endpoints',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/src/a.ts`,
            isDev: true,
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'src/a.ts',
            tag: 'missing',
          },
          {
            dep: '@moojo/endpoints',
            dir: `${dir}/modules/a`,
            isDev: false,
            packageJsonPath: `${dir}/modules/a/package.json`,
            tag: 'obsolete',
          },
        ])
      })
      test('detects type-only imports and marks them as dev dependencies', async () => {
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: {} },
          'modules/a/src/a.ts': `import type { TypeOnlyDep } from 'type-lib'; export function a() {}`,
          'modules/a/tests/a.spec.ts': `// No test here`,
          'modules/b/package.json': { name: 'b', devDependencies: { 'type-lib': '3.0.0' } },
          'modules/b/tests/b.spec.ts': `import type {whatever} from 'type-lib';`,
        }
        const { dir, results } = await runFindViolations(recipe)
        expect(results).toEqual([
          {
            tag: 'missing',
            dep: 'type-lib',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/src/a.ts`,
            isDev: true, // Should be marked as a dev dependency
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'src/a.ts',
          },
        ])

        // Test fix: should add as devDependency
        const fixed = await runFix(recipe)
        expect(fixed['modules/a/package.json']).toEqual({
          name: 'a',
          dependencies: {},
          devDependencies: { 'type-lib': expect.any(String) },
        })
      })

      test('handles mixed regular and type-only imports from the same package', async () => {
        // Uses @acme/mixed-lib (not @moojo/) to verify internal package detection
        // works based on inRepoPackageNames, not prefix matching
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: {} },
          'modules/a/src/a.ts': [
            `import { RegularDep } from '@acme/mixed-lib';`,
            `import type { TypeOnlyDep } from '@acme/mixed-lib';`,
            `export function a() {}`,
          ].join('\n'),
          'modules/a/tests/a.spec.ts': `// No test here`,
          // @acme/mixed-lib is an internal package (has its own module folder)
          'modules/mixed-lib/package.json': { name: '@acme/mixed-lib', dependencies: {} },
          'modules/mixed-lib/src/index.ts': `export const RegularDep = 1; export type TypeOnlyDep = string;`,
        }
        const { dir, results } = await runFindViolations(recipe)

        // We'll have one missing dependency, but it should be added as a regular dependency
        // even though there's also a type-only import
        expect(results).toEqual([
          {
            tag: 'missing',
            dep: '@acme/mixed-lib',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/src/a.ts`,
            isDev: false,
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'src/a.ts',
          },
        ])

        // Test fix: should add as regular dependency with version 1.0.0 (internal package)
        const fixed = await runFix(recipe)
        expect(fixed['modules/a/package.json']).toEqual({
          name: 'a',
          dependencies: { '@acme/mixed-lib': '1.0.0' },
        })
      })

      test('if type-only imports exist in src and regular imports in tests, should be added as dev dependency', async () => {
        // Uses @acme/dual-lib (not @moojo/) to verify internal package detection
        // works based on inRepoPackageNames, not prefix matching
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: {} },
          'modules/a/src/a.ts': `import type { TypeOnlyDep } from '@acme/dual-lib'; export function a() {}`,
          'modules/a/tests/a.spec.ts': `import { RegularDep } from '@acme/dual-lib'; // Test code`,
          // @acme/dual-lib is an internal package (has its own module folder)
          'modules/dual-lib/package.json': { name: '@acme/dual-lib', dependencies: {} },
          'modules/dual-lib/src/index.ts': `export const RegularDep = 1; export type TypeOnlyDep = string;`,
        }
        const { dir, results } = await runFindViolations(recipe)

        // Should detect both imports, but since one is a test file and one is type-only,
        // both should indicate they're dev dependencies
        expect(results).toEqual([
          {
            tag: 'missing',
            dep: '@acme/dual-lib',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/src/a.ts`,
            isDev: true,
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'src/a.ts',
          },
          {
            tag: 'missing',
            dep: '@acme/dual-lib',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/tests/a.spec.ts`,
            isDev: true,
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'tests/a.spec.ts',
          },
        ])

        // Test fix: should add as devDependency with version 1.0.0 (internal package)
        const fixed = await runFix(recipe)
        expect(fixed['modules/a/package.json']).toEqual({
          name: 'a',
          dependencies: {},
          devDependencies: { '@acme/dual-lib': '1.0.0' },
        })
      })

      test('properly handles type imports with multiple named imports', async () => {
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: {} },
          'modules/a/src/a.ts': `import type { Type1, Type2, Type3 } from 'multi-types'; export function a() {}`,
          'modules/a/tests/a.spec.ts': `// No test here`,
          'modules/b/package.json': { name: 'b', devDependencies: { 'multi-types': '3.0.0' } },
          'modules/b/tests/b.spec.ts': `import type {whatever} from 'multi-types';`,
        }
        const { dir, results } = await runFindViolations(recipe)

        expect(results).toEqual([
          {
            tag: 'missing',
            dep: 'multi-types',
            dir: `${dir}/modules/a`,
            file: `${dir}/modules/a/src/a.ts`,
            isDev: true,
            packageJsonPath: `${dir}/modules/a/package.json`,
            pathInModule: 'src/a.ts',
          },
        ])

        // Test fix: should add as devDependency
        const fixed = await runFix(recipe)
        expect(fixed['modules/a/package.json']).toEqual({
          name: 'a',
          dependencies: {},
          devDependencies: { 'multi-types': '3.0.0' },
        })
      })

      test.skip('moves dependency from dependencies to devDependencies if only type imports exist', async () => {
        const recipe = {
          'package.json': { name: 'root' },
          'modules/a/package.json': { name: 'a', dependencies: { 'type-only-lib': '1.0.0' } },
          'modules/a/src/a.ts': `import type { SomeType } from 'type-only-lib'; export function a() {}`,
          'modules/a/tests/a.spec.ts': `// No test here`,
        }

        const { dir, results } = await runFindViolations(recipe)
        expect(results).toEqual([
          {
            tag: 'obsolete',
            dep: 'type-only-lib',
            dir: `${dir}/modules/a`,
            packageJsonPath: `${dir}/modules/a/package.json`,
          },
        ])

        // It should now detect that this dependency should be a devDependency instead
        const fixed = await runFix(recipe)
        expect(fixed).toMatchObject({
          'modules/a/package.json': { name: 'a', dependencies: {}, devDependencies: { 'type-only-lib': '1.0.0' } },
        })
      })
    })
  })
  describe('local file import', () => {
    test('detects imports of local files which does not end with a .js extension (when enabled)', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`import foo from './foo'`].join('\n'),
      }
      expect(await runFindViolations(recipe, false)).toMatchObject({ results: [] })
      const { dir, results } = await runFindViolations(recipe, true)
      expect(results).toEqual([
        {
          importedPath: './foo',
          file: `${dir}/modules/a/src/a.ts`,
          packageJsonPath: `${dir}/modules/a/package.json`,
          span: {
            filePath: `${dir}/modules/a/src/a.ts`,
            from: { character: 16, line: 0 },
            to: { character: 23, line: 0 },
            fromPos: 16,
            toPos: 23,
          },
          tag: 'localFileImportExtension',
          extensionToAdd: '.js',
        },
      ])
      expect(await run(recipe, false, false, true)).toEqual('err')
      expect(getOutput()).toEqual([
        '📢 Dependency Audit Complete 📢',
        '',
        'Found 1 issue requiring fixes:',
        '',
        '1. Missing .js extension in local import:',
        '   • Location: modules/a/src/a.ts:1:17',
        '   • Import: ./foo',
        '   • Fix: Local file imports must include .js extension for ESM compatibility',
        '',
        '',
        '👉 To automatically fix these issues, run:',
        'yarn deps:fix',
        '',
      ])
    })
    test('does not flag local imports that do have an extension', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`import foo from './foo.json'`].join('\n'),
      }
      expect(await runFindViolations(recipe, true)).toMatchObject({ results: [] })
    })
    test('is auto-fixable', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`import foo from './foo'`].join('\n'),
      }
      const fixed = await runFix(recipe, true)
      expect(fixed['modules/a/src/a.ts']).toEqual(`import foo from './foo.js'`)
    })
    test('when fixing respects the existing quotes', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/a.ts': [`import foo from "./foo"`].join('\n'),
      }
      const fixed = await runFix(recipe, true)
      expect(fixed['modules/a/src/a.ts']).toEqual(`import foo from "./foo.js"`)
    })
    test('correctly fixes across multiple packages', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/q/package.json': { name: 'q', dependencies: {} },
        'modules/q/src/q.ts': [
          `import a1 from './alpha'`,
          `import b from './some/path/to/beta'`,
          `import c from './some/other/path/to/gamma.js'`,
        ].join('\n'),
        'modules/r/package.json': { name: 'r', dependencies: {} },
        'modules/r/src/r.ts': [
          `import a2 from './alpha'`,
          `import b from './some/path/to/beta.js'`,
          `import c from './some/other/path/to/gamma'`,
        ].join('\n'),
      }
      const fixed = await runFix(recipe, true)
      expect(fixed['modules/q/src/q.ts']).toEqual(
        [
          `import a1 from './alpha.js'`,
          `import b from './some/path/to/beta.js'`,
          `import c from './some/other/path/to/gamma.js'`,
        ].join('\n'),
      )
      expect(fixed['modules/r/src/r.ts']).toEqual(
        [
          `import a2 from './alpha.js'`,
          `import b from './some/path/to/beta.js'`,
          `import c from './some/other/path/to/gamma.js'`,
        ].join('\n'),
      )
    })
    test('detects and fixes .jsx extension for JSX files', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/index.ts': [`import MyComponent from './my-component'`].join('\n'),
        'modules/a/src/my-component.jsx': [`export default function MyComponent() { return null }`].join('\n'),
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toMatchObject([
        {
          tag: 'localFileImportExtension',
          importedPath: './my-component',
          extensionToAdd: '.jsx',
        },
      ])

      const fixed = await runFix(recipe, true)
      expect(fixed['modules/a/src/index.ts']).toEqual(`import MyComponent from './my-component.jsx'`)
    })
    test('correctly handles mixed .js and .jsx files in the same module', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/index.ts': [`import util from './util'`, `import MyComponent from './my-component'`].join('\n'),
        'modules/a/src/util.js': [`export default function util() { return 42 }`].join('\n'),
        'modules/a/src/my-component.jsx': [`export default function MyComponent() { return null }`].join('\n'),
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toHaveLength(2)
      expect(results.find(r => r.tag === 'localFileImportExtension' && r.importedPath === './util')).toMatchObject({
        tag: 'localFileImportExtension',
        extensionToAdd: '.js',
      })
      expect(
        results.find(r => r.tag === 'localFileImportExtension' && r.importedPath === './my-component'),
      ).toMatchObject({
        tag: 'localFileImportExtension',
        extensionToAdd: '.jsx',
      })

      const fixed = await runFix(recipe, true)
      expect(fixed['modules/a/src/index.ts']).toEqual(
        [`import util from './util.js'`, `import MyComponent from './my-component.jsx'`].join('\n'),
      )
    })
    test('defaults to .js when neither .js nor .jsx file exists', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/index.ts': [`import missing from './missing'`].join('\n'),
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toHaveLength(1)
      expect(results[0]).toMatchObject({
        tag: 'localFileImportExtension',
        importedPath: './missing',
        extensionToAdd: '.js',
      })
    })
    test('does not flag directory imports when index.ts exists', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/main.ts': [`import { foo } from './utils'`].join('\n'),
        'modules/a/src/utils/index.ts': [`export const foo = 42`].join('\n'),
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toEqual([])
    })
    test('does not flag directory imports when index.tsx exists', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/main.ts': [`import { MyComponent } from './components'`].join('\n'),
        'modules/a/src/components/index.tsx': [`export const MyComponent = () => <div>Hello</div>`].join('\n'),
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toEqual([])
    })
    test('flags extensionless imports of files from upper directories', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/x/y.ts': [`import foo from '../foo'`, `import bar from '../../bar'`].join('\n'),
        'modules/a/src/foo.ts': `export const foo = 3`,
        'modules/a/bar.ts': `export const bar = 3`,
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toMatchObject([
        {
          tag: 'localFileImportExtension',
          importedPath: '../foo',
          extensionToAdd: '.js',
        },
        {
          tag: 'localFileImportExtension',
          importedPath: '../../bar',
          extensionToAdd: '.js',
        },
      ])
    })
    test('does not flag extensionless imports of upper directories', async () => {
      const recipe = {
        'package.json': { name: 'root' },
        'modules/a/package.json': { name: 'a', dependencies: {} },
        'modules/a/src/x/y.ts': [`import foo from '../foo'`, `import bar from '../../bar'`].join('\n'),
        'modules/a/src/foo/index.ts': `export const foo = 3`,
        'modules/a/bar/index.ts': `export const bar = 3`,
      }
      const { results } = await runFindViolations(recipe, true)
      expect(results).toEqual([])
    })
  })
})
