import {check} from "./room.mjs";
import {PublicKey} from "@solana/web3.js";

// Bind a human-readable, non-transaction signature to a single public post.
export function chatPayload(origin,{id,wallet,text,time},now=Date.now()) {
  check(typeof id==="string" && /^p[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id),"Invalid room.");
  check(typeof wallet==="string" && wallet.length<=44 && new PublicKey(wallet).toBase58()===wallet &&
    PublicKey.isOnCurve(new PublicKey(wallet).toBytes()),"Invalid wallet.");
  check(Number.isSafeInteger(time) && Math.abs(now-time)<120000,"Message expired. Check your clock and sign again.");
  check(typeof text==="string" && text.length<=300 && text && text===text.trim() &&
    !/[\u0000-\u0009\u000b-\u001f\u202a-\u202e\u2066-\u2069]/u.test(text),"Use a plain text message of up to 300 characters.");
  return new TextEncoder().encode(["Pingy public chat on Solana devnet",origin,"Room "+id,"Wallet "+wallet,
    new Date(time).toISOString(),"Publish this message",text].join("\n"));
}
