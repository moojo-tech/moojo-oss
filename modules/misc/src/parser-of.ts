// competes with the one in endpoints module
export type ParserOf<T> = { parse: (input: unknown) => T }
