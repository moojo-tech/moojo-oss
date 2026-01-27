import type { Span } from './span.js'

export interface Import {
  filePath: string
  /**
   * The package name that is imported: will be set to "@a/b" on import('@a/b/c/d/e')
   */
  // TODO(imaman): rename
  imported: string
  // TODO(imaman): rename
  /**
   * The verbatim value appearing inside the import statement: will be set to "@a/b/c/d/e" on import('@a/b/c/d/e')
   */
  importedPath: string
  /**
   * Whether this is a type-only import (import type {...} from '...')
   */
  isTypeOnly: boolean
  /**
   * Whether the imported package should be listed under devDependencies (true) or dependencies (false)
   */
  isDev: boolean
  span: Span
}
