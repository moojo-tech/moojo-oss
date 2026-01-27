export function getEnv<T extends string>() {
  return {
    get: (envVarName: T): string => {
      const ret = process.env[envVarName] // eslint-disable-line no-process-env
      if (!ret) {
        throw new Error(`Failed to get ${envVarName}`)
      }
      return ret
    },
  }
}
