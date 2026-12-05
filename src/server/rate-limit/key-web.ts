// The same counter key as `counterKey` in key.ts, derived with Web Crypto so it runs in the Edge
// middleware, which has no node:crypto. key-web.test.ts pins the two to the same output, so a
// counter written by one is found by the other. Keep the two in step.
const encoder = new TextEncoder();

export async function counterKeyWeb(secret: string, scope: string, value: string): Promise<string> {
  if (secret.length === 0) throw new Error("rate-limit secret must not be empty");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${scope}:${value}`)));
  let binary = "";
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
