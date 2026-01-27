export function isEmpty(u: unknown) {
  return (
    u === undefined ||
    u === null ||
    (typeof u === 'object' && Object.keys(u).length === 0) ||
    (typeof u === 'string' && u.trim() === '')
  )
}
