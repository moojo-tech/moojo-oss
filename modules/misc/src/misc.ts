/**
 * This class is intended to be created via `aTimeoutOf()`.
 * Its goal is to provide a human-friendly syntax for pausing for a given amount of time.
 */
export class Timeout {
  constructor(private readonly promise: Promise<void>) {}

  hasPassed(): Promise<void> {
    return this.promise
  }
}

/**
 * Returns a new Timeout object
 *
 * @param ms duration (in millisecond) for the timeout to occur
 */
export function aTimeoutOf(ms: number): Timeout {
  return new Timeout(new Promise(resolve => setTimeout(resolve, ms)))
}

/**
 * Converts a buffer into UUID format (8-4-4-4-12 hexadecimal digits separated by hyphens). The function expects a
 * buffer of at least 16 bytes (128 bits) and formats the first 16 bytes into UUID format. Any additional bytes beyond
 * the first 16 are ignored.
 *
 * @param buf - The input buffer to convert. Must be at least 16 bytes.
 * @returns A string in UUID format (e.g., "01234567-89ab-cdef-0123-456789abcdef")
 */
export function toUuidFormat(buf: Buffer) {
  if (buf.length < 16) {
    throw new Error(`Buffer length must be at least 16 bytes (received ${buf.length})`)
  }
  // Lower-casing as per https://www.ietf.org/rfc/rfc4122.txt: "The hexadecimal values "a" through "f" are output as
  // lower case characters and are case insensitive on input".
  const h = buf.toString('hex').toLowerCase()
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20, 32)].join('-')
}
