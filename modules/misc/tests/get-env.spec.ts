import { getEnv } from '../src/get-env.js'

const subenv = getEnv<'TEST_VAR'>()

describe('getEnv', () => {
  test('should return the value of the environment variable if it exists', () => {
    process.env.TEST_VAR = 'testValue' // eslint-disable-line no-process-env

    const result = subenv.get('TEST_VAR')
    expect(result).toEqual('testValue')
  })
})
