import { shouldNeverHappen } from '@moojo/misc-constructs'

export function trimTrailing(s: string, suffix: string) {
  if (suffix.length === 0) {
    return s
  }

  while (s.endsWith(suffix)) {
    s = s.slice(0, -suffix.length)
  }

  return s
}

/**
 * Sanitizes a string such that it can be used as a file name.
 */
export function toReasonableFileName(input: string) {
  return input
    .split('')
    .map(c => (c.match(ALLOWED_FILE_NAME_SYMBOLS) ? c : '_'))
    .join('')
}
const ALLOWED_FILE_NAME_SYMBOLS = /[a-zA-Z0-9_-]/

export function partition(input: string, ...predicates: ((c: string) => boolean)[]) {
  const ret = []
  let i = 0

  for (const p of predicates) {
    const start = i
    while (i < input.length && p(input[i])) {
      ++i
    }

    ret.push(input.slice(start, i))
  }

  if (i < input.length) {
    throw new Error(`The input string could not be fully partitioned (remainder: "${input.slice(i, i + 100)}")`)
  }

  return ret
}

export function threeWaySplit(
  input: string,
  prefixPredicate: (c: string) => boolean,
  suffixPredicate: (c: string) => boolean,
) {
  let i = 0
  while (i < input.length && prefixPredicate(input[i])) {
    ++i
  }

  let j = input.length - 1
  while (j >= i && suffixPredicate(input[j])) {
    --j
  }

  return {
    prefix: input.slice(0, i),
    mid: input.slice(i, j + 1),
    suffix: input.slice(j + 1),
  }
}

export function pluralize(s: string, occurrences: number) {
  return occurrences === 1 ? s : s + 's'
}

type FormatMode = 'COMMAS' | 'POSTFIX'

/**
 * Formats a number to a more readable string representation with units or commas.
 * For example, with "POSTFIX" mode, 1500 will be converted to '1.5K', 1000 to '1K'.
 * With "COMMAS" mode, 1500 will be converted to '1,500'.
 * Works until trillions.
 *
 * @param {number} num - The number to format.
 * @param {FormatMode} mode - The formatting mode: either "COMMAS" or "POSTFIX".
 * @returns {string} The formatted number as a string with units or commas.
 */
export function formatNumber(num: number, mode: FormatMode = 'POSTFIX') {
  if (mode === 'COMMAS') {
    return num.toLocaleString('en') // Use toLocaleString to format number with commas
  }

  if (mode === 'POSTFIX') {
    let formattedNum: number
    let unit = ''
    const sign = num < 0 ? '-' : ''

    const absNum = Math.abs(num)
    if (absNum >= 1e15) {
      throw new Error(`The inputted number is too large (quadrillion and beyond is unsupported)`)
    } else if (absNum >= 1e12) {
      formattedNum = Math.floor((absNum * 10) / 1e12) / 10
      unit = 'T'
    } else if (absNum >= 1e9) {
      formattedNum = Math.floor((absNum * 10) / 1e9) / 10
      unit = 'B'
    } else if (absNum >= 1e6) {
      formattedNum = Math.floor((absNum * 10) / 1e6) / 10
      unit = 'M'
    } else if (absNum >= 1e3) {
      formattedNum = Math.floor((absNum * 10) / 1e3) / 10
      unit = 'K'
    } else {
      formattedNum = absNum
    }

    const formattedStr = formattedNum % 1 === 0 ? formattedNum.toFixed(0) : formattedNum.toFixed(1)
    return sign + formattedStr + unit
  }

  shouldNeverHappen(mode)
}
