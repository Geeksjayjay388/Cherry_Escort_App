import * as ExpoCrypto from 'expo-crypto';
import { Platform } from 'react-native';

type CryptoGlobal = typeof globalThis & { crypto?: Crypto };

// Browsers already provide a secure, read-only Web Crypto global. The native
// shim is only needed by React Native runtimes such as Hermes.
if (Platform.OS !== 'web') {
  const runtime = globalThis as CryptoGlobal;
  const cryptoApi = runtime.crypto ?? ({} as Crypto);

  if (typeof cryptoApi.getRandomValues !== 'function') {
    cryptoApi.getRandomValues = ((array: ArrayBufferView) => ExpoCrypto.getRandomValues(array as Uint8Array)) as Crypto['getRandomValues'];
  }

  if (typeof cryptoApi.subtle !== 'object') {
    Object.defineProperty(cryptoApi, 'subtle', {
      configurable: true,
      value: {
        digest: async (algorithm: AlgorithmIdentifier, data: BufferSource) => {
          const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
          if (name.toUpperCase().replace('-', '') !== 'SHA256') {
            throw new Error(`Unsupported Expo crypto digest algorithm: ${name}`);
          }
          return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data);
        },
      } as SubtleCrypto,
    });
  }

  if (!runtime.crypto) {
    Object.defineProperty(runtime, 'crypto', {
      configurable: true,
      writable: true,
      value: cryptoApi,
    });
  }
}
