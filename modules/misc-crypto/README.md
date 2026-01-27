this module provides a library cryptographic primitives (private/public keys, message signining, signature verficiation, etc.) in a cross platform-compatible manner.

Other modules should use only this module for making cryptographic computations. Directly using either node's builtin `crypto` module or the browser's subtle API is discouraged.
