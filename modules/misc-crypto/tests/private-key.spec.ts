import { getPlatform } from '@moojo/node-platform'

import { MiscCrypto } from '../src/misc-crypto.js'

describe('private-key', () => {
  const miscCrypto = new MiscCrypto(getPlatform())

  test('supports signining a message with a private key and verifying the signaute with a public key', async () => {
    const privateKey = await miscCrypto.createPrivateKey()
    const sigAbc = await privateKey.signMessage('abc')
    const sigAbd = await privateKey.signMessage('abd')
    const publicKey = privateKey.publicKey
    expect(await publicKey.verifySignature(sigAbc, 'abc')).toEqual(true)
    expect(await publicKey.verifySignature(sigAbc, 'abd')).toEqual(false)
    expect(await publicKey.verifySignature(sigAbd, 'abc')).toEqual(false)
    expect(await publicKey.verifySignature(sigAbd, 'abd')).toEqual(true)
  })
  test('a key can exported to JSON and imported back', async () => {
    const k = await miscCrypto.createPrivateKey()
    const exported = await k.export()
    const imported = await miscCrypto.parsePrivateKey(exported)
    const publicKey = imported.publicKey
    const sigAbc = await imported.signMessage('abc')
    const sigAbd = await imported.signMessage('abd')
    expect(await publicKey.verifySignature(sigAbc, 'abc')).toEqual(true)
    expect(await publicKey.verifySignature(sigAbc, 'abd')).toEqual(false)
    expect(await publicKey.verifySignature(sigAbd, 'abc')).toEqual(false)
    expect(await publicKey.verifySignature(sigAbd, 'abd')).toEqual(true)
  })
  test('the public and private key can be exported and then imported independenly of each other', async () => {
    const priv1 = await miscCrypto.createPrivateKey()
    const pub1 = priv1.publicKey

    const priv2 = await miscCrypto.parsePrivateKey(await priv1.export())
    const pub2 = await miscCrypto.parsePublicKey(await pub1.export())

    const sig1 = await priv1.signMessage('11')
    const sig2 = await priv2.signMessage('22')
    expect(await pub2.verifySignature(sig1, '11')).toEqual(true)
    expect(await pub1.verifySignature(sig2, '22')).toEqual(true)

    expect(await pub2.verifySignature(sig1, '33')).toEqual(false)
    expect(await pub1.verifySignature(sig2, '33')).toEqual(false)
  })
  test('two different private keys signing the same message produce different signatures', async () => {
    const k1 = await miscCrypto.createPrivateKey()
    const k2 = await miscCrypto.createPrivateKey()
    const sig1 = await k1.signMessage('xyz')
    const sig2 = await k2.signMessage('xyz')

    const pub1 = k1.publicKey
    const pub2 = k2.publicKey
    expect(await pub1.verifySignature(sig1, 'xyz')).toEqual(true)
    expect(await pub1.verifySignature(sig2, 'xyz')).toEqual(false)
    expect(await pub2.verifySignature(sig1, 'xyz')).toEqual(false)
    expect(await pub2.verifySignature(sig2, 'xyz')).toEqual(true)
  })
  test('the private key is exported as a hex string inside an object', async () => {
    const k1 = await miscCrypto.createPrivateKey()
    const exported = await k1.export()
    expect(exported).toMatchObject({
      bytesHex: expect.stringMatching(/^[a-f0-9]+$/),
    })
  })
  test('the public key is exported as a hex strings', async () => {
    const k1 = await miscCrypto.createPrivateKey()
    const exported = await k1.publicKey.export()
    expect(exported).toMatch(/^[a-f0-9]+$/)
  })
  describe('encryption/decryption', () => {
    test('can decrypt ciphertext that was encrypted with its matching pubic key', async () => {
      const privateKey = await miscCrypto.createPrivateKey()
      const { publicKey } = privateKey

      const cipherText = await publicKey.encrypt('the quick brown fox')
      expect(await privateKey.decrypt(cipherText)).toEqual('the quick brown fox')
    })
    test('two different ciphertexts yield different cleartexts', async () => {
      const privateKey = await miscCrypto.createPrivateKey()
      const { publicKey } = privateKey

      const cipherText1 = await publicKey.encrypt('abc1')
      const cipherText2 = await publicKey.encrypt('abc2')

      expect(await privateKey.decrypt(cipherText1)).toEqual('abc1')
      expect(await privateKey.decrypt(cipherText2)).toEqual('abc2')
    })
    test('ciphertext cannot be mixed between keypairs', async () => {
      const privateKey1 = await miscCrypto.createPrivateKey()
      const privateKey2 = await miscCrypto.createPrivateKey()

      const cipherText1 = await privateKey1.publicKey.encrypt('abc1')
      const cipherText2 = await privateKey2.publicKey.encrypt('abc2')

      expect(await privateKey1.decrypt(cipherText1)).toEqual('abc1')
      expect(await privateKey2.decrypt(cipherText2)).toEqual('abc2')

      await expect(privateKey1.decrypt(cipherText2)).rejects.toThrow('could not decrypt:')
      await expect(privateKey2.decrypt(cipherText1)).rejects.toThrow('could not decrypt:')
    })
    test('an imported public(private) key can encrypt(decrypt)', async () => {
      const k = await miscCrypto.createPrivateKey()
      const exported = await k.export()
      const imported = await miscCrypto.parsePrivateKey(exported)

      const cipherText1 = await imported.publicKey.encrypt('abc1')
      expect(await imported.decrypt(cipherText1)).toEqual('abc1')

      const cipherText2 = await imported.publicKey.encrypt('abc2')
      expect(await imported.decrypt(cipherText2)).toEqual('abc2')
    })
    test('an imported private key can decrypt ciphertext from a non-imported public key', async () => {
      const privateKey = await miscCrypto.createPrivateKey()
      const { publicKey } = privateKey

      const imported = await miscCrypto.parsePrivateKey(await privateKey.export())

      const cipherText = await publicKey.encrypt('the quick brown fox')
      expect(await imported.decrypt(cipherText)).toEqual('the quick brown fox')
    })
    test('a non-imported private key can decrypt ciphertext from an imported public key', async () => {
      const privateKey = await miscCrypto.createPrivateKey()
      const { publicKey } = privateKey

      const imported = await miscCrypto.parsePublicKey(await publicKey.export())

      const cipherText = await imported.encrypt('the quick brown fox')
      expect(await privateKey.decrypt(cipherText)).toEqual('the quick brown fox')
    })
  })
})
