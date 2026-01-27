// TODO(imaman): not sure we want to keep it
export function print(...args: unknown[]) {
  console.log(...args) // eslint-disable-line no-console
}

export function printError(...args: unknown[]) {
  console.error(...args) // eslint-disable-line no-console
}
