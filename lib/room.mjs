import bs58 from "bs58";
import { PublicKey } from "@solana/web3.js";
import { Buffer } from "buffer";

export const DEVNET = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
export const PINGY = new PublicKey("FSvYheeHSLjU6UKqka5AnMeaPwsQBrLm8dCL4VtFpf5R");
export const PUMP = new PublicKey("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P");
export const sizes = { thread: 8+68+32+3+8+16+4+8+2, escrow:76, receipt:100, fee:9, deposit:142 };
export function check(condition, message) {
  if (!condition) throw new Error(message);
}
export async function sha(input) {
  return Buffer.from(await crypto.subtle.digest("SHA-256", typeof input === "string" ? Buffer.from(input) : input));
}
export function lamports(input) {
  const value = String(input ?? "").trim() || "0";
  check(/^(?:\d{1,9}(?:\.\d{0,9})?|\.\d{1,9})$/.test(value), "Enter SOL with up to 9 decimal places.");
  const [units, decimal = ""] = value.split(".");
  const amount = Number(units) * 1e9 + Number(decimal.padEnd(9,"0"));
  check(Number.isSafeInteger(amount) && amount <= 100e9, "Enter at most 100 SOL.");
  return amount;
}
export function funding(input, setup = 0) {
  check(Number.isSafeInteger(input) && Number.isSafeInteger(setup) && input >= 0 && setup >= 0, "Invalid room amount.");
  const gross = input ? input - setup : 0;
  const fee = Math.ceil(gross / 100);
  check(!input || gross > fee, "Enter more than setup and the 1% fee, or leave the amount blank.");
  return { setup, gross, fee, net: gross - fee, total: setup + gross };
}
export function safeLink(raw, kind) {
  let text = String(raw || "").trim();
  if (!text) return "";
  if (kind === "x" && /^@?[A-Za-z0-9_]{1,15}$/.test(text)) text = "https://x.com/" + text.replace(/^@/,"");
  let url;
  try { url = new URL(text); } catch {}
  check(url?.protocol === "https:" && !url.username && !url.password && url.href.length <= 180,
    "Enter a valid HTTPS link for " + kind + ".");
  if (kind === "x") check(/^(www\.)?(x|twitter)\.com$/.test(url.hostname), "Use an X or Twitter profile URL.");
  if (kind === "telegram") check(["t.me","telegram.me"].includes(url.hostname), "Use a t.me link.");
  return url.href;
}
export function media(value, required = false) {
  if (!value && !required) return "";
  check(typeof value === "string" && value.length <= (required ? 2100000 : 1400000), "Use a smaller image.");
  const m = /^data:image\/(png|gif|jpeg);base64,/.exec(value);
  check(m && /^[A-Za-z0-9+/]+=*$/u.test(value.slice(m[0].length)), "Choose a PNG, JPG or GIF.");
  const bytes = Buffer.from(value.slice(m[0].length), "base64");
  const magic = {png:"89504e470d0a1a0a", gif:"47494638", jpeg:"ffd8ff"}[m[1]];
  check(bytes.length > 12 && bytes.subarray(0,8).toString("hex").startsWith(magic), "Invalid image content.");
  return value;
}
export function normalizeDraft(raw) {
  const name = String(raw.name || "").trim(), symbol = String(raw.symbol || "").trim().toUpperCase();
  check(name && Buffer.byteLength(name) <= 32 && !/[\x00-\x1F]/.test(name), "Name must fit in 32 UTF-8 bytes.");
  check(/^[A-Z0-9]{1,10}$/.test(symbol), "Ticker must be 1–10 letters or numbers.");
  const description = String(raw.description || "").trim();
  check(description.length <= 200, "Use a description of 200 characters or less.");
  const {mode, wallets, target, bps, preset, spend, creator, nonce} = raw;
  check(typeof nonce === "string" && /^[0-9a-f-]{36}$/.test(nonce), "Invalid draft identifier.");
  check(typeof creator === "string" && new PublicKey(creator).toBase58() === creator &&
    PublicKey.isOnCurve(new PublicKey(creator).toBytes()), "Connect a signing wallet.");
  check(Number.isSafeInteger(spend) && spend >= 0 && spend <= 100e9, "Invalid creator amount.");
  if (mode === "instant") {
    check(wallets === 0 && target === 0 && bps === 0 && preset === null, "Instant launches have no room targets.");
  } else {
    check(mode === "spawn" && ["fast","balanced","high_quality","custom"].includes(preset), "Select a launch preset.");
    check(Number.isInteger(wallets) && wallets >= 10 && wallets <= 50, "Choose 10–50 approved wallets.");
    check(Number.isInteger(target) && target >= 1e9 && target <= 100e9, "Enter a target between 1 and 100 SOL.");
    check(Number.isInteger(bps) && bps >= 200 && bps <= 2000, "Choose a 2–20% wallet cap.");
  }
  // Fixed ordering gives the client and service the same content digest.
  return {name, symbol, description, creator, mode, preset, wallets, target, bps, spend, nonce,
    twitter:safeLink(raw.twitter,"x"), telegram:safeLink(raw.telegram,"telegram"), website:safeLink(raw.website,"website"),
    image:media(raw.image,true), banner:media(raw.banner)};
}
export async function roomId(draft) {
  return "p"+bs58.encode(await sha(JSON.stringify(normalizeDraft(draft))));
}
export function uriFor(origin, id) {
  const url = new URL(origin);
  check(url.protocol === "https:" && url.origin === origin && /^[p][1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id), "Check the public metadata address.");
  const uri = origin + "/api/rooms?id=" + id + "&part=metadata";
  check(uri.length <= 200, "Metadata URI exceeds 200 bytes.");
  return uri;
}
export function metadata(d,uri) {
  const data = { name:d.name, symbol:d.symbol, description:d.description, image:uri.replace("part=metadata","part=image"), showName:true };
  for(const field of ["twitter","telegram","website"]) if(d[field]) data[field] = d[field];
  if(d.banner) data.banner = uri.replace("part=metadata","part=banner");
  return data;
}
export function uint(n, bytes) {
  check(Number.isSafeInteger(n) && n >= 0, "Invalid integer.");
  const data = Buffer.alloc(bytes);
  if (bytes === 8) data.writeBigUInt64LE(BigInt(n));
  else data.writeUIntLE(n,0,bytes);
  return data;
}
export const str = s => Buffer.concat([uint(Buffer.byteLength(s),4),Buffer.from(s)]);
export const disc = async name => (await sha(name)).subarray(0,8);
export async function createDigest(d,uri) {
  return sha(Buffer.concat([await disc("global:create_v2"), str(d.name),str(d.symbol),str(uri),
    new PublicKey(d.creator).toBuffer(), Buffer.alloc(11)]));
}
export async function addresses(id, wallet) {
  const seed = await sha(id);
  const pda = (label, ...rest) => PublicKey.findProgramAddressSync([Buffer.from(label), ...rest],PINGY)[0];
  return {thread:pda("thread",seed), escrow:pda("escrow",seed), receipt:pda("pump",seed),
    buyer:pda("buyer",seed), fee:pda("fee_vault"), deposit:wallet && pda("deposit",seed,new PublicKey(wallet).toBuffer())};
}
export async function verifyRoom(id, draft, uri, accounts) {
  const [t,r] = accounts;
  check(t?.owner.equals(PINGY) && r?.owner.equals(PINGY) && t.data.length === sizes.thread && r.data.length === sizes.receipt,
    "Waiting for confirmed Pingy room accounts.");
  const b = Buffer.from(t.data), receipt = Buffer.from(r.data);
  const offset = 12 + id.length;
  const instant = draft.mode === "instant";
  check(b.subarray(0,8).equals(await disc("account:Thread")) && b.subarray(8,offset).equals(str(id))
    && b.subarray(offset,offset+32).equals(new PublicKey(draft.creator).toBuffer())
    && b[offset+34] === (instant ? 3 : 2)
    && b.readUInt32LE(offset+59) === draft.wallets && b.readBigUInt64LE(offset+63) === BigInt(draft.target)
    && b.readUInt16LE(offset+71) === draft.bps
    && receipt.subarray(0,8).equals(await disc("account:PumpReceipt"))
    && receipt.subarray(8,40).equals(await createDigest(draft,uri)), "Room details differ from the on-chain agreement.");
  const mint = new PublicKey(receipt.subarray(40,72));
  const live = !mint.equals(PublicKey.default);
  check(b[offset+32] === Number(live), "Room confirmation is incomplete.");
  return {live, mint:live ? mint.toBase58() : "", tokens:receipt.readBigUInt64LE(72), claimed:receipt.readBigUInt64LE(80),
    claims:receipt.readUInt32LE(88), launchedAt:Number(receipt.readBigInt64LE(92))*1000,
    count:b.readUInt32LE(offset+39), allocated:Number(b.readBigUInt64LE(offset+43)), escrow:Number(b.readBigUInt64LE(offset+51))};
}
export function launchBlock(d, state, wallet) {
  if (!state) return "Checking on-chain progress…";
  if (state.live) return "Token created on Solana devnet.";
  if (d.mode !== "instant") {
    if (state.count < d.wallets || state.allocated !== d.target)
      return "Waiting for approved contributions and the wallet minimum.";
  }
  if (wallet !== d.creator) return "Ready for the creator’s signature.";
  return "";
}
