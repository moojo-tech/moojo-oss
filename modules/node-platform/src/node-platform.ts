import * as crypto from 'crypto'
import { TextEncoder } from 'util'

class NodePlatform {
  readonly type = 'node'

  readonly subtle = crypto.webcrypto.subtle

  uuid() {
    return crypto.randomUUID()
  }

  textEncoder() {
    return new TextEncoder()
  }

  textDecoder() {
    // We intentionally use the global TextDecoder (which is WHATWG compliant) and not the one from 'util'.
    return new TextDecoder()
  }
}

export function getPlatform() {
  return new NodePlatform()
}
