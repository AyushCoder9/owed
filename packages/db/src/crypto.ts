import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

/** AES-256-GCM. `bind` ties the text to its owner, so it can't be moved to another account. */
function seal(key: Buffer, plain: string | Buffer, bind: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(bind));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
function unseal(key: Buffer, sealed: string, bind: string): Buffer {
  const raw = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12), { authTagLength: 16 });
  d.setAAD(Buffer.from(bind));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]);
}

export class Vault {
  private readonly master: Buffer;
  constructor(masterBase64: string) {
    this.master = Buffer.from(masterBase64, "base64");
    if (this.master.length !== 32) throw new Error("OWED_MASTER_KEY must be 32 bytes, in base64");
  }
  newDataKey = (userId: string) => seal(this.master, randomBytes(32), `key:${userId}`);
  open(userId: string, wrapped: string) {
    const key = unseal(this.master, wrapped, `key:${userId}`);
    return {
      seal: (text: string) => seal(key, text, userId),
      sealBytes: (raw: Buffer, name: string) => Buffer.from(seal(key, raw, `${userId}:${name}`), "base64"),
      unsealBytes: (raw: Buffer, name: string) => unseal(key, raw.toString("base64"), `${userId}:${name}`),
      unseal: (text: string) => unseal(key, text, userId).toString("utf8"),
    };
  }
  /** A stable code that reveals nothing and can't be reversed without the master key. */
  code = (text: string) => createHmac("sha256", this.master).update(text).digest("base64url").slice(0, 32);
}
export type Box = ReturnType<Vault["open"]>;
