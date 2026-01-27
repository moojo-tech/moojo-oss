// TODO(imaman): consider consolidating this module into a "repo-craft" modules which will host all
// packing/dep-tracking/credits/licences stuff.

// TODO(imaman): nonetheless this module need to be renamed. it's not misc.

import fs from 'fs'
import path from 'path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * Locates the root directory of the project by searching for a package.json file.
 * @param startDir The directory to start the search from (default: current file's directory)
 * @returns The full path to the project root directory
 * @throws Error if the project root (package.json) is not found
 */
export function locateRoot(startDir: string = __dirname): string {
  let currentDir = startDir

  while (currentDir !== path.parse(currentDir).root) {
    if (fs.existsSync(path.join(currentDir, 'package.json')) && fs.existsSync(path.join(currentDir, '/modules'))) {
      return currentDir
    }
    currentDir = path.dirname(currentDir)
  }

  throw new Error('Project root (package.json) not found in any ancestor directory')
}

/**
 * Searches for the 'modules' directory in ancestor directories of the project tree.
 * Uses locateRoot to find the project root, then looks for a 'modules' directory.
 * @param startDir The directory to start the search from (default: current file's directory)
 * @returns The full path to the 'modules' directory
 * @throws Error if 'modules' directory is not found in the project root
 */
export function locateModulesDirInAncestors(startDir: string): string {
  const rootDir = path.resolve(locateRoot(startDir))
  const modulesDir = path.join(rootDir, 'modules')

  if (fs.existsSync(modulesDir)) {
    return modulesDir
  }

  throw new Error(`'modules' directory not found in project root (${rootDir})`)
}
