import type { PackageJson } from './package-json.js'

export interface PackageJsonSnapshot {
  dirs: {
    /** Absoulte path to a directory of package */
    dir: string
    /** Absoulte path to the package.json in dir */
    packageJsonPath: string
    /** The actual content of the package.json file */
    packageJson: PackageJson
  }[]
  packageJsons: Map<string, PackageJson>
}
