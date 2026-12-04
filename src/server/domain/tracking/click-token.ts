const TOKEN_BYTES = 16;

// An opaque 128-bit token, base64url without padding (PRD 10.8.1 step 6): 22 characters. The
// randomness is passed in, so this stays pure and a test can fix it.
export function mintClickToken(randomBytes: (length: number) => Uint8Array): string {
  const bytes = randomBytes(TOKEN_BYTES);
  if (bytes.length !== TOKEN_BYTES) throw new Error(`click token needs ${TOKEN_BYTES} random bytes`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
