import { getPlatform } from '../src/node-platform.js'

describe('node-platform', () => {
  test('reports its type', async () => {
    expect(getPlatform().type).toEqual('node')
  })
})
