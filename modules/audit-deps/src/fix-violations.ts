import { groupBy, sortBy } from '@moojo/misc'
import { shouldNeverHappen } from '@moojo/misc-constructs'
import type { PackageJson } from '@moojo/misc-module'
import { readPackageJson } from '@moojo/misc-module'
import fs from 'fs'

import { lookupNpmVersion } from './npm-version-lookup.js'
import type {
  LocalFileImportExtensionViolation,
  MissingDepViolation,
  ObsoleteDepViolation,
  Violation,
} from './violation.js'

export interface FixViolationsOptions {
  resolveFromNpm: boolean
}

export function fixViolations(
  _startDir: string,
  allViolations: Violation[],
  packageNameToVersion: Map<string, string>,
  inRepoPackageNames: string[],
  options: FixViolationsOptions,
) {
  const unfixed: Violation[] = []
  const violationsByPackageJson = groupBy(allViolations, at => at.packageJsonPath)

  const changedFiles: string[] = []
  for (const [packageJsonPath, group] of Object.entries(violationsByPackageJson)) {
    const content = readPackageJson(packageJsonPath)
    const c0 = JSON.stringify(content)
    for (const v of group) {
      if (v.tag === 'deepImport' || v.tag === 'selfImport') {
        // do not fix (at least at the moment)
        unfixed.push(v)
      } else if (v.tag === 'missing') {
        fixMissingDep(v, content, packageNameToVersion, inRepoPackageNames, options.resolveFromNpm)
      } else if (v.tag === 'obsolete') {
        fixObsoleteDep(v, content)
      } else if (v.tag === 'localFileImportExtension') {
        // handled later
      } else {
        shouldNeverHappen(v)
      }
    }

    const c1 = JSON.stringify(content)
    if (c0 !== c1) {
      fs.writeFileSync(packageJsonPath, JSON.stringify(content, null, 2) + '\n')
      changedFiles.push(packageJsonPath)
    }
  }

  const filtered = allViolations.flatMap(at => (at.tag === 'localFileImportExtension' ? [at] : []))
  for (const [file, group] of Object.entries(groupBy(filtered, at => at.file))) {
    fixLocalFileImportExtension(file, group)
    changedFiles.push(file)
  }

  return { unfixed, changedFiles }
}

/**
 * Returns the @types package name for a given package, or undefined if the package
 * is a scoped package (like @foo/bar) or already a @types package.
 */
function getTypesPackageName(packageName: string): string | undefined {
  // Skip if already a @types package
  if (packageName.startsWith('@types/')) {
    return undefined
  }
  // Handle scoped package, based on: https://github.com/DefinitelyTyped/DefinitelyTyped?tab=readme-ov-file#npm
  if (packageName.startsWith('@')) {
    const parts = packageName.slice(1).split('/')
    if (parts.length !== 2) {
      throw new Error(`Package name not supported: "${packageName}"`)
    }

    return `@types/${parts[0]}__${parts[1]}`
  }
  return `@types/${packageName}`
}

/**
 * Fixes a missing dependency violation by adding the dependency to package.json.
 * If the dependency is resolved from npm (not found in repo), also adds the corresponding
 * @types package to devDependencies if it exists on npm.
 */
function fixMissingDep(
  violation: MissingDepViolation,
  packageJson: PackageJson,
  packageNameToVersion: Map<string, string>,
  inRepoPackageNames: string[],
  resolveFromNpm: boolean,
): void {
  let v: string | undefined
  let versionFromNpm = false

  if (inRepoPackageNames.includes(violation.dep)) {
    v = '1.0.0'
  } else {
    v = packageNameToVersion.get(violation.dep)
    if (!v && resolveFromNpm) {
      // Look up the latest version from npm
      const npmVersion = lookupNpmVersion(violation.dep)
      if (npmVersion) {
        v = `^${npmVersion}`
        versionFromNpm = true
      }
    }
  }

  if (!v) {
    throw new Error(
      `no version found for ${violation.dep} in ${violation.packageJsonPath} (due to ${violation.pathInModule})`,
    )
  }

  // Set isDev to true for type-only imports - this is the key change
  const isDevDependency = violation.isDev

  const dependencyKey = isDevDependency ? 'devDependencies' : 'dependencies'

  let obj = packageJson[dependencyKey]
  if (!obj) {
    obj = {}
    packageJson[dependencyKey] = obj
  }
  obj[violation.dep] = v

  // If we added a new dependency from npm, check if @types package exists and add it
  if (versionFromNpm) {
    const typesPackageName = getTypesPackageName(violation.dep)
    if (typesPackageName && !packageJson.devDependencies?.[typesPackageName]) {
      const typesVersion = lookupNpmVersion(typesPackageName)
      if (typesVersion) {
        if (!packageJson.devDependencies) {
          packageJson.devDependencies = {}
        }
        packageJson.devDependencies[typesPackageName] = `^${typesVersion}`
      }
    }
  }
}

function fixObsoleteDep(violation: ObsoleteDepViolation, packageJson: PackageJson) {
  if (violation.isDev) {
    delete packageJson.devDependencies?.[violation.dep]
  } else {
    delete packageJson.dependencies?.[violation.dep]
  }
}

function fixLocalFileImportExtension(file: string, violations: LocalFileImportExtensionViolation[]) {
  let content = fs.readFileSync(file, 'utf-8')
  const sorted = sortBy(violations, at => at.span.fromPos)
  for (let i = 1; i < sorted.length; ++i) {
    const a = sorted[i - 1]
    const b = sorted[i]
    if (a.span.toPos > b.span.fromPos) {
      throw new Error(`Overlap between violations positions: ${JSON.stringify(a.span)} and ${JSON.stringify(b.span)}`)
    }
  }

  for (let i = sorted.length - 1; i >= 0; --i) {
    const v = sorted[i]
    content = content.slice(0, v.span.toPos - 1) + v.extensionToAdd + content.slice(v.span.toPos - 1)
  }

  fs.writeFileSync(file, content)
}
