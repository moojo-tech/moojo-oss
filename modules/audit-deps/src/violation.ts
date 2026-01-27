import type { Span } from './span.js'

export interface MissingDepViolation {
  /**
   * A dependency that is imported in a source file but is not stated in the corresponding package.json file
   */
  tag: 'missing'
  /**
   * Location of the package dir (absolute path)
   */
  dir: string
  /**
   * Location of the package's package.json file (absolute path)
   */
  packageJsonPath: string
  /**
   * The name of the dependency (a package name)
   */
  dep: string
  /**
   * Whether this dependency should be add to the devDependencies object in the package.json file
   */
  isDev: boolean
  /**
   * Location of the file that imports the dependency (absolute path)
   */
  file: string
  /**
   * Relative path from dir to file
   */
  pathInModule: string
}

export interface ObsoleteDepViolation {
  /**
   * A dependency that is listed in package.json but no file imported.
   */
  tag: 'obsolete'
  /**
   * Location of the package inside the (mono)repo (absolute path)
   */
  dir: string
  /**
   * Location of the package's package.json file (absolute path)
   */
  packageJsonPath: string
  /**
   * The name of the dependency (a package name)
   */
  dep: string
  /**
   * Whether this dependency should be removed from the devDependencies object (true) or from the dependencies object
   * (false) in the package.json file
   */
  isDev: boolean
}

export interface SelfImportViolation {
  /**
   * A dependency where a file imports its own package
   */
  tag: 'selfImport'
  /**
   * Location of the package inside the (mono)repo (absolute path)
   */
  module: string
  /**
   * Location of the package's package.json file (absolute path)
   */
  packageJsonPath: string
  /**
   * Location of the file that makes the violating import (absolute path)
   */
  file: string
  /**
   * The name of the (self) imported package.
   */
  imported: string
  /**
   * Where is the violation import located
   */
  span: Span
}

export interface DeepImportViolation {
  /**
   * An import statement which directly imports a file from another package (instead of importing the package itself).
   */
  tag: 'deepImport'
  /**
   * Location of the package's package.json file (path in repo)
   */
  packageJsonPath: string
  /**
   * Location of the file that makes the violating import (path in repo)
   */
  file: string
  /**
   * The verbatim value that appears in the violating import statement
   */
  // TODO(imaman): rename
  importedPath: string
  /**
   * Where is the violation import located
   */
  span: Span
}

export interface LocalFileImportExtensionViolation {
  /**
   * An import statement which directly imports a file from another package (instead of importing the package itself).
   */
  tag: 'localFileImportExtension'
  /**
   * Location of the package's package.json file (path in repo)
   */
  packageJsonPath: string
  /**
   * Location of the file that makes the violating import (path in repo)
   */
  file: string
  /**
   * The verbatim value that appears in the violating import statement
   */
  // TODO(imaman): rename
  importedPath: string
  /**
   * Where is the violation import located
   */
  span: Span
  /**
   * The extension to add to the import (.js or .jsx)
   */
  extensionToAdd: '.js' | '.jsx'
}

export type Violation =
  | MissingDepViolation
  | ObsoleteDepViolation
  | SelfImportViolation
  | DeepImportViolation
  | LocalFileImportExtensionViolation
