import type { PackageJson } from '@moojo/misc-module'
import fs from 'fs'
import { Module } from 'module'
import path from 'path'
import ts from 'typescript'

import type { Import } from './import.js'

export interface ExtractionResult {
  missing: Import[]
  obsolete: { dep: string; isDev: boolean }[]
  selfImports: Import[]
  deepImports: Import[]
  allImports: Import[]
}

export async function extractImportsAndListings(
  dir: string,
  packageJson: PackageJson,
  inRepoPackageNames: string[],
): Promise<ExtractionResult> {
  if (!fs.existsSync(dir)) {
    throw new Error(`Directory not found: ${dir}`)
  }
  const allImports = [
    ...collectImports(collectSourceFiles(path.join(dir, 'src')), false),
    ...collectImports(collectSourceFiles(path.join(dir, 'tests')), true),
  ]

  const { missing, obsolete } = findListingViolations(packageJson, allImports)
  const { selfImports, deepImports } = findImportViolations(allImports, packageJson.name, inRepoPackageNames, dir)

  return { missing, obsolete, selfImports, deepImports, allImports }
}

function findListingViolations(packageJson: PackageJson, imports: Import[]) {
  let allowedStaleDeps: string[] = []
  const listKey = 'allowedStaleDeps'
  const a = (packageJson as unknown as Partial<Record<string, unknown>>)[listKey]
  if (a) {
    if (!Array.isArray(a)) {
      throw new Error(`in package.json of ${packageJson.name} the ${listKey} entry is not an array`)
    }

    const f = a.find(at => typeof at !== 'string')
    if (f) {
      throw new Error(`in package.json of ${packageJson.name} the ${listKey} entry is not an array of strings`)
    }

    allowedStaleDeps = a.flatMap(at => (typeof at === 'string' ? [at] : []))
  }

  const listedDeps = [
    ...Object.keys(packageJson.dependencies ?? {}).map(at => ({ dep: at, isDev: false })),
    ...Object.keys(packageJson.devDependencies ?? {}).map(at => ({ dep: at, isDev: true })),
  ]

  const shouldBeListed = (at: Import) => {
    if (Module.builtinModules.includes(at.imported)) {
      return false
    }

    if (at.imported.startsWith('.')) {
      return false
    }

    return true
  }

  const isListed = (at: Import) => listedDeps.some(ld => ld.dep === at.imported && ld.isDev === at.isDev)

  const neededRuntimeDeps = new Set(imports.filter(at => !at.isDev).map(at => at.imported))
  const needed = imports
    .filter(imp => shouldBeListed(imp))
    .filter(at => (at.isDev ? !neededRuntimeDeps.has(at.imported) : true))

  const missing = needed.filter(at => !isListed(at))

  const obsolete = listedDeps.filter(ld => {
    const isNeeded = needed.some(at => at.imported === ld.dep && at.isDev === ld.isDev)
    if (isNeeded) {
      return false
    }

    if (allowedStaleDeps.includes(ld.dep)) {
      return false
    }

    return true
  })

  return { missing, obsolete }
}

function findImportViolations(
  allImports: Import[],
  packageName: string,
  inRepoPackageNames: string[],
  packageDir: string,
) {
  const selfImports = allImports.filter(at => at.imported === packageName)

  // Detects imports such as:
  //   import { something } from '@moojo/dev-flow-api/src/abc'
  // which indicates that "abc.ts" is not exported by "@moojo/dev-flow-api/src/index.ts"
  const deepImports = allImports.filter(at => {
    const isByName = !at.imported.startsWith('.')
    if (isByName) {
      return inRepoPackageNames.includes(at.imported) && at.importedPath !== at.imported
    } else {
      const normalizedDir = path.normalize(path.dirname(at.filePath))
      const resolved = path.join(normalizedDir, at.importedPath)
      const isOutOfPackage = !resolved.startsWith(path.normalize(packageDir))
      return isOutOfPackage
    }
  })

  // TODO(imaman): we need to handle deep-imports also of this form:
  //   import { Driver } from '../../integration-testing-toolkit/src/driver'
  // That is, imports that use relative path which breaks out of the current package's boundaries

  return { selfImports, deepImports }
}

function collectImports(filePaths: string[], isDev: boolean) {
  const ret: Import[] = []
  for (const filePath of filePaths) {
    const fileContent = fs.readFileSync(filePath, 'utf-8')
    const sourceFile = ts.createSourceFile(filePath, fileContent, ts.ScriptTarget.ES2015, true)

    ts.forEachChild(sourceFile, node => {
      // TODO(imaman): I think we do not handle namespace imports (import * as A from 'a')
      if (ts.isImportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const importPath = node.moduleSpecifier.text
        const fromPos = node.moduleSpecifier.getStart()
        const fromLoc = sourceFile.getLineAndCharacterOfPosition(fromPos)

        const toPos = node.moduleSpecifier.getEnd()
        const toLoc = sourceFile.getLineAndCharacterOfPosition(toPos)

        // Check if this is a type-only import (import type { X } from 'foo')
        const isTypeOnly = node.importClause?.isTypeOnly === true

        ret.push({
          filePath,
          imported: toPackageName(importPath),
          importedPath: importPath,
          isDev: isDev || isTypeOnly,
          isTypeOnly,
          span: {
            filePath,
            fromPos,
            toPos,
            from: { line: fromLoc.line, character: fromLoc.character },
            to: { line: toLoc.line, character: toLoc.character },
          },
        })
      }

      // Handle export declarations: export * from './a', export { x } from './a'
      if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const importPath = node.moduleSpecifier.text
        const fromPos = node.moduleSpecifier.getStart()
        const fromLoc = sourceFile.getLineAndCharacterOfPosition(fromPos)

        const toPos = node.moduleSpecifier.getEnd()
        const toLoc = sourceFile.getLineAndCharacterOfPosition(toPos)

        // Check if this is a type-only export (export type { X } from 'foo')
        const isTypeOnly = node.isTypeOnly === true

        ret.push({
          filePath,
          imported: toPackageName(importPath),
          importedPath: importPath,
          isDev: isDev || isTypeOnly,
          isTypeOnly,
          span: {
            filePath,
            fromPos,
            toPos,
            from: { line: fromLoc.line, character: fromLoc.character },
            to: { line: toLoc.line, character: toLoc.character },
          },
        })
      }
    })
  }
  return ret
}

function collectSourceFiles(...files: string[]): string[] {
  return files.flatMap(f => collectSourceFilesImpl(f).flatMap(at => at))
}

function collectSourceFilesImpl(f: string): string[] {
  if (!fs.existsSync(f)) {
    return []
  }
  const s = fs.statSync(f)
  if (s.isFile()) {
    if (!f.endsWith('.ts') && !f.endsWith('.tsx')) {
      return []
    }
    return [f]
  }

  if (s.isDirectory()) {
    return fs.readdirSync(f, { withFileTypes: true }).flatMap(entry => collectSourceFilesImpl(path.join(f, entry.name)))
  }

  return []
}

const toPackageName = (s: string) => (s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0])
