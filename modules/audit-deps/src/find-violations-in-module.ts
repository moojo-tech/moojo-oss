import type { PackageJson } from '@moojo/misc-module'
import fs from 'fs'
import path from 'path'

import { extractImportsAndListings } from './extract-imports-and-listings.js'
import type {
  DeepImportViolation,
  MissingDepViolation,
  ObsoleteDepViolation,
  SelfImportViolation,
  Violation,
} from './violation.js'

const CONTRACT_DEPENDENCIES = ['@openzeppelin/contracts']

const isContractDependency = (dep: string) => CONTRACT_DEPENDENCIES.some(d => dep.includes(d))

/**
 * Checks if a dependency is a TypeScript type declaration package and if the corresponding
 * runtime package is included in the package dependencies.
 *
 * @param dep The package name to check
 * @param packageJson The package.json object
 * @returns True if dep is a TypeScript type declaration package with its runtime dependency included
 */
const isTypesPackageWithRuntimeDep = (dep: string, packageJson: PackageJson): boolean => {
  // Check if it's a @types package
  if (dep.startsWith('@types/')) {
    // Extract the runtime package name (e.g., 'foo' from '@types/foo')
    const runtimePackage = dep.substring('@types/'.length)

    // Check if the runtime package is included in dependencies or devDependencies
    const allDeps = {
      ...(packageJson.dependencies || {}),
      ...(packageJson.devDependencies || {}),
    }

    return runtimePackage in allDeps
  }

  return false
}

/**
 * Analyzes a module for dependency violations by scanning the module's source code and package.json file.
 *
 * @param packageJson - The package.json object of the module being analyzed
 * @param dir - The absolute path to the module directory
 * @param packageName - The name of the package being analyzed
 */
export async function findViolationsInModule(
  packageJson: PackageJson,
  dir: string,
  inRepoPackageNames: string[],
): Promise<Violation[]> {
  const packageJsonPath = path.join(dir, 'package.json')

  const extractionResult = await extractImportsAndListings(dir, packageJson, inRepoPackageNames)

  const mapped = extractionResult.missing
    .map(
      imp =>
        ({
          tag: 'missing' as const,
          dir,
          packageJsonPath,
          dep: imp.imported,
          file: imp.filePath,
          isDev: imp.isDev,
          pathInModule: path.relative(dir, imp.filePath),
        } satisfies MissingDepViolation),
    )
    .filter(at => at.dep !== packageJson.name)

  const missingRuntimeDeps = new Set(mapped.filter(at => !at.isDev).map(at => at.dep))
  const missing = mapped.filter(at => (at.isDev ? !missingRuntimeDeps.has(at.dep) : true))

  const obsoletes = extractionResult.obsolete
    .filter(d => !isContractDependency(d.dep))
    .filter(d => !isTypesPackageWithRuntimeDep(d.dep, packageJson))
    .map(
      d =>
        ({
          tag: 'obsolete',
          dir,
          packageJsonPath,
          dep: d.dep,
          isDev: d.isDev,
        } satisfies ObsoleteDepViolation),
    )

  const selfImportViolations = extractionResult.selfImports.map(
    ia =>
      ({
        tag: 'selfImport',
        module: dir,
        packageJsonPath,
        file: ia.filePath,
        imported: ia.imported,
        span: ia.span,
      } satisfies SelfImportViolation),
  )

  const deepImports = extractionResult.deepImports.map(
    di =>
      ({
        tag: 'deepImport',
        file: di.filePath,
        importedPath: di.importedPath,
        packageJsonPath,
        span: di.span,
      } satisfies DeepImportViolation),
  )

  const localFileImportExtension = extractionResult.allImports
    .filter(at => at.importedPath.startsWith(`.`) && !path.extname(at.importedPath))
    .filter(at => {
      // Allow imports like './a/b/c' if './a/b/c/index.ts' or './a/b/c/index.tsx' exists
      const importingFileDir = path.dirname(at.filePath)
      const resolvedPath = path.resolve(importingFileDir, at.importedPath)
      const isDirectoryImport =
        fs.existsSync(path.join(resolvedPath, 'index.ts')) || fs.existsSync(path.join(resolvedPath, 'index.tsx'))
      return !isDirectoryImport
    })
    .map(at => {
      // Determine which extension to add by checking if the file exists
      const importingFileDir = path.dirname(at.filePath)
      const resolvedPath = path.resolve(importingFileDir, at.importedPath)

      let extensionToAdd: '.js' | '.jsx' = '.js'
      if (fs.existsSync(resolvedPath + '.jsx')) {
        extensionToAdd = '.jsx'
      } else if (fs.existsSync(resolvedPath + '.js')) {
        extensionToAdd = '.js'
      }
      // If neither exists, default to .js

      return {
        tag: 'localFileImportExtension',
        file: at.filePath,
        importedPath: at.importedPath,
        packageJsonPath,
        span: at.span,
        extensionToAdd,
      } satisfies Violation
    })

  return [...missing, ...obsoletes, ...selfImportViolations, ...deepImports, ...localFileImportExtension]
}
