import type { SourceCodeLocation } from './source-code-location.js'

export interface Span {
  /** absolute path to the source file */
  filePath: string

  fromPos: number
  toPos: number
  from: SourceCodeLocation
  to: SourceCodeLocation
}
