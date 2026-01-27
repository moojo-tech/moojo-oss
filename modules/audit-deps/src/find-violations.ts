import { locateModulesDirInAncestors, readPackageJsons } from '@moojo/misc-module'
import path from 'path'

import { findViolationsInModule } from './find-violations-in-module.js'
import type { Violation } from './violation.js'

export interface FindViolationsOptions {
  enableJsImports: boolean
}

export async function findViolations(startDir: string, options: FindViolationsOptions, paths: string[] = []) {
  const modulesDir = locateModulesDirInAncestors(startDir)
  const modulesInfo = readPackageJsons(modulesDir)

  const filteredDirs =
    paths.length === 0
      ? modulesInfo.dirs
      : modulesInfo.dirs.filter(at => paths.includes(path.relative(startDir, at.dir)))

  const packageNames = modulesInfo.dirs.map(at => at.packageJson.name)
  const violationLists: Violation[][] = await Promise.all(
    filteredDirs.map(at => findViolationsInModule(at.packageJson, at.dir, packageNames)),
  )

  const violations = violationLists.flat().filter(
    at =>
      ({
        missing: true,
        deepImport: true,
        obsolete: true,
        selfImport: true,
        localFileImportExtension: options.enableJsImports,
      }[at.tag]),
  )

  return { violations, modulesInfo, inRepoPackageNames: packageNames }
}
