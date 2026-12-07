// Cryptographic password hashing utilities using Web Crypto API (PBKDF2-HMAC-SHA256)
// with a standards-compliant pure-JS PBKDF2-HMAC-SHA256 fallback for non-secure contexts.

const PBKDF2_PREFIX = '$pbkdf2-sha256$';
const DEFAULT_ITERATIONS = 100000;
const SALT_BYTES = 16;
const KEY_BITS = 256;

const bytesToHex = (bytes: Uint8Array): string => {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
};

const hexToBytes = (hex: string): Uint8Array => {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
};

const constantTimeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

const getRandomSalt = (length: number): Uint8Array => {
  const salt = new Uint8Array(length);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(salt);
  } else {
    for (let i = 0; i < length; i++) {
      salt[i] = Math.floor(Math.random() * 256);
    }
  }
  return salt;
};

// --- Pure-JS SHA-256 / HMAC-SHA256 / PBKDF2-SHA256 fallback (for environments without crypto.subtle) ---

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const sha256Bytes = (data: Uint8Array): Uint8Array => {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
};

const hmacSha256 = (keyBytes: Uint8Array, message: Uint8Array): Uint8Array => {
  const blockSize = 64;
  let k = keyBytes;
  if (k.length > blockSize) {
    k = sha256Bytes(k);
  }
  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(k);

  const iPad = new Uint8Array(blockSize + message.length);
  const oPad = new Uint8Array(blockSize + 32);
  for (let i = 0; i < blockSize; i++) {
    iPad[i] = paddedKey[i] ^ 0x36;
    oPad[i] = paddedKey[i] ^ 0x5c;
  }
  iPad.set(message, blockSize);
  const innerHash = sha256Bytes(iPad);
  oPad.set(innerHash, blockSize);
  return sha256Bytes(oPad);
};

const pbkdf2Sha256Fallback = (passwordBytes: Uint8Array, salt: Uint8Array, iterations: number, dkLen: number): Uint8Array => {
  const blocks = Math.ceil(dkLen / 32);
  const dk = new Uint8Array(blocks * 32);
  for (let blockIndex = 1; blockIndex <= blocks; blockIndex++) {
    const saltWithIndex = new Uint8Array(salt.length + 4);
    saltWithIndex.set(salt);
    new DataView(saltWithIndex.buffer).setUint32(salt.length, blockIndex, false);

    let u = hmacSha256(passwordBytes, saltWithIndex);
    const t = new Uint8Array(u);
    for (let i = 1; i < iterations; i++) {
      u = hmacSha256(passwordBytes, u);
      for (let j = 0; j < 32; j++) {
        t[j] ^= u[j];
      }
    }
    dk.set(t, (blockIndex - 1) * 32);
  }
  return dk.slice(0, dkLen);
};

const derivePbkdf2Bits = async (password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> => {
  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);

  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const keyMaterial = await globalThis.crypto.subtle.importKey(
      'raw',
      passwordBytes,
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const saltBuffer = new Uint8Array(salt).buffer;
    const derivedBits = await globalThis.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      KEY_BITS
    );
    return new Uint8Array(derivedBits);
  }

  return pbkdf2Sha256Fallback(passwordBytes, salt, iterations, KEY_BITS / 8);
};

export const isPasswordHashed = (storedValue?: string): boolean => {
  if (typeof storedValue !== 'string') return false;
  if (!storedValue.startsWith(PBKDF2_PREFIX)) return false;
  const parts = storedValue.split('$');
  // ['', 'pbkdf2-sha256', iterations, saltHex, hashHex]
  if (parts.length !== 5) return false;
  const iterations = Number(parts[2]);
  return Number.isInteger(iterations) && iterations > 0 && parts[3].length >= 16 && parts[4].length === 64;
};

export const hashPassword = async (plainPassword: string): Promise<string> => {
  const salt = getRandomSalt(SALT_BYTES);
  const derived = await derivePbkdf2Bits(plainPassword, salt, DEFAULT_ITERATIONS);
  return `${PBKDF2_PREFIX}${DEFAULT_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(derived)}`;
};

export const verifyPassword = async (plainPassword: string, storedPassword: string): Promise<boolean> => {
  if (!storedPassword) return false;

  if (!isPasswordHashed(storedPassword)) {
    return constantTimeEqual(plainPassword, storedPassword);
  }

  const parts = storedPassword.split('$');
  const iterations = Number(parts[2]);
  const saltHex = parts[3];
  const expectedHashHex = parts[4];

  if (!Number.isInteger(iterations) || iterations <= 0 || !saltHex || !expectedHashHex) {
    return false;
  }

  const salt = hexToBytes(saltHex);
  const derived = await derivePbkdf2Bits(plainPassword, salt, iterations);
  const actualHashHex = bytesToHex(derived);
  return constantTimeEqual(actualHashHex, expectedHashHex);
};
