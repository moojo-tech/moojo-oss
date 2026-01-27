import type { ParserOf } from './parser-of.js'

export function validate<T>(parser: ParserOf<T>, input: T) {
  return parser.parse(input)
}
