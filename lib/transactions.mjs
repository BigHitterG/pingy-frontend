import {Buffer} from "buffer";
import {PublicKey, TransactionInstruction, SystemProgram, SYSVAR_INSTRUCTIONS_PUBKEY,
  ComputeBudgetProgram, TransactionMessage, VersionedTransaction, AddressLookupTableProgram, PACKET_DATA_SIZE} from "@solana/web3.js";
import {getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID as TOKEN, ASSOCIATED_TOKEN_PROGRAM_ID as ATA} from "@solana/spl-token";
import bs58 from "bs58";
import {addresses, check, createDigest, DEVNET, disc, PINGY, PUMP, sha, sizes, str, uint} from "./room.mjs";

const meta = (pubkey, isWritable = true, isSigner = false) => ({pubkey:new PublicKey(pubkey), isWritable, isSigner});
const readonly = key => meta(key,false);
const signer = key => meta(key,true,true);
const sys = readonly(SystemProgram.programId);
const programs = [readonly(TOKEN), readonly(ATA),sys];
const vaultOf = (mint,owner) => getAssociatedTokenAddressSync(mint,owner,true,TOKEN);
async function pingy(name,id,keys,...args) {
  return new TransactionInstruction({programId:PINGY,keys,data:Buffer.concat([await disc("global:"+name),str(id),...args])});
}
export async function setupCost(rpc, withDeposit) {
  const {fee} = await addresses("");
  const existing = await rpc.getAccountInfo(fee);
  const parts = [sizes.thread,sizes.receipt,sizes.escrow];
  if (!existing) parts.push(sizes.fee);
  if (withDeposit) parts.push(sizes.deposit);
  return (await Promise.all(parts.map(n => rpc.getMinimumBalanceForRentExemption(n)))).reduce((a,b)=>a+b,0);
}
export async function openIxs(id,d,uri,gross) {
  const a = await addresses(id,d.creator);
  const ix = await pingy("open_pump_room",id,[signer(d.creator),meta(a.thread),meta(a.escrow),meta(a.receipt),meta(a.fee),sys],
    uint(d.wallets,4),uint(d.target,8),uint(d.bps,2),await createDigest(d,uri));
  return gross ? [ix, await actionIx("ping_deposit",id,d.creator,{gross})] : [ix];
}
export async function actionIx(action,id,wallet,{gross,user,mint}={}) {
  const a = await addresses(id,user || wallet);
  const head = [signer(wallet),meta(a.thread)];
  const deposit = meta(a.deposit);
  if(action === "ping_deposit") return pingy(action,id,[...head,deposit,meta(a.escrow),meta(a.fee),sys],uint(gross,8));
  if(action === "unping_withdraw") return pingy(action,id,[...head,deposit,meta(a.escrow)]);
  if(action === "claim_pump"){
    const pk = new PublicKey(mint);
    return pingy(action,id,[...head,meta(a.escrow),meta(a.receipt),readonly(a.buyer),readonly(pk),
      meta(vaultOf(pk,a.buyer)),deposit,meta(vaultOf(pk,new PublicKey(wallet))),...programs]);
  }
  check(["deny_pending","approve_user","revoke_approved_user"].includes(action),"Unsupported room action.");
  return pingy(action,id,[...head,deposit],new PublicKey(user).toBuffer());
}
export async function launchIxs(id,d,uri,mint,quote) {
  const {makePumpIxs} = await import("./pump.mjs");
  const a = await addresses(id);
  const group = d.mode === "spawn";
  const {create,buy,ata} = await makePumpIxs(d,uri,mint,group ? a.buyer : new PublicKey(d.creator),quote);
  check(create.programId.equals(PUMP) && (await sha(create.data)).equals(await createDigest(d,uri)), "Pump SDK version mismatch.");
  const keys = [signer(d.creator),meta(a.thread),meta(a.escrow),meta(a.receipt),meta(a.buyer),
    readonly(mint),meta(vaultOf(mint,a.buyer)),readonly(SYSVAR_INSTRUCTIONS_PUBKEY),meta(a.fee),...programs];
  if(group) {
    check(buy?.programId.equals(PUMP) && buy.keys.length === 17 && buy.keys[8].pubkey.equals(a.buyer), "Unexpected Pump buy format.");
    keys.push(...buy.keys.map(k => ({...k,isSigner:false}))); // buyer signs inside Pingy
  }
  const launch = await pingy("launch_pump",id,keys,uint(group ? quote.minimum : 0,8));
  return [ComputeBudgetProgram.setComputeUnitLimit({units:800000}),create,launch,...(!group && buy ? [ata,buy] : [])];
}
export async function verifyDevnet(rpc) {
  const [genesis, programs] = await Promise.all([rpc.getGenesisHash(),rpc.getMultipleAccountsInfo([PINGY,PUMP])]);
  check(genesis === DEVNET,"Wrong Solana network. Only devnet is enabled.");
  check(programs.every(a=>a?.executable),"Pingy and Pump must both be deployed on devnet.");
}
export function compile(payerKey,instructions, recentBlockhash,tables=[]) {
  const message = new TransactionMessage({payerKey,instructions,recentBlockhash}).compileToV0Message(tables);
  const tx = new VersionedTransaction(message);
  let size = Infinity;
  try { size = tx.serialize().length; } catch(e) { if(!(e instanceof RangeError)) throw e; }
  return {tx,size};
}
// One shared table is enough for both launch paths. These keys never depend
// on the room, the creator or the mint. No table authority can change a key
// already in a slot. web3 compiles against the actual addresses from RPC.
export function commonKeys(ixs) {
  const create = ixs[1], launch = ixs[2];
  const buy = launch.keys.slice(12);
  return [...new Set([...([1,4,6,7,8,9,10,11,14].map(i=>create.keys[i])),
    ...[2,4,12].map(i=>buy[i]), launch.keys[7],launch.keys[8]].map(k=>k.pubkey.toBase58()))].map(x=>new PublicKey(x));
}
export function lookupIxs(authority, recentSlot, addresses) {
  const [create,table] = AddressLookupTableProgram.createLookupTable({authority,payer:authority,recentSlot});
  const extend = AddressLookupTableProgram.extendLookupTable({lookupTable:table,authority,payer:authority,addresses});
  return {table,ixs:[create,extend]};
}
export function canRetry(status,height,lastValidBlockHeight) {
  if(status?.err) return "failed";
  if(["confirmed","finalized"].includes(status?.confirmationStatus)) return "confirmed";
  return !status && height > lastValidBlockHeight ? "expired" : "waiting";
}
export async function reconcile(rpc,record) {
  const {value} = await rpc.getSignatureStatuses([record.signature],{searchTransactionHistory:true});
  const height = value[0] ? 0 : await rpc.getBlockHeight("finalized");
  return canRetry(value[0],height,record.lastValidBlockHeight);
}
export async function preflight({rpc,wallet,ixs,table,mint}){
  const payer=new PublicKey(wallet);
  await verifyDevnet(rpc);
  const tables = [];
  if(table) {
    const {value} = await rpc.getAddressLookupTable(new PublicKey(table));
    check(value?.isActive(),"The devnet launch address table is unavailable.");
    tables.push(value);
  }
  const {blockhash,lastValidBlockHeight} = await rpc.getLatestBlockhash("confirmed");
  const {tx,size} = compile(payer,ixs,blockhash,tables);
  check(size <= PACKET_DATA_SIZE,"Launch needs the shared devnet address table. No transaction sent.");
  if(mint) tx.sign([mint]);
  const [balance,sim]=await Promise.all([
    mint ? rpc.getBalance(payer,"confirmed") : null,
    rpc.simulateTransaction(tx,{sigVerify:false,commitment:"confirmed",
      ...(mint ? {accounts:{encoding:"base64",addresses:[wallet]}} : {})})
  ]);
  check(!sim.value.err,"Devnet simulation failed. No transaction sent. " +
    (sim.value.logs?.find(l=>l.includes("Error Message:")) || JSON.stringify(sim.value.err)));
  const cost=mint ? balance-sim.value.accounts?.[0]?.lamports : 0;
  check(Number.isSafeInteger(cost) && cost>=0,"Could not estimate the wallet debit. Review again.");
  return {cost,tx,lastValidBlockHeight};
}
export async function send({rpc,provider,wallet,ixs,table,mint,save,progress,maxCost}) {
  const payer = new PublicKey(wallet);
  const sameWallet = () => check(provider?.publicKey?.equals?.(payer) || provider?.publicKey?.toString() === wallet, "Wallet changed. Review again.");
  sameWallet();
  check(typeof provider.signTransaction === "function","Connect a wallet supporting Solana v0 transactions.");
  progress("Checking Solana devnet and simulating…");
  const {tx,cost,lastValidBlockHeight}=await preflight({rpc,wallet,ixs,table,mint});
  check(!mint || cost<=maxCost,"The simulated wallet cost increased. Close and review the launch again.");
  sameWallet();
  progress("Review the devnet transaction in your wallet.");
  const expected = Buffer.from(tx.message.serialize());
  const signed = await provider.signTransaction(tx);
  sameWallet();
  check(expected.equals(Buffer.from(signed.message.serialize())) && signed.signatures.every(s=>s.some(Boolean)),
    "The signed transaction changed or is missing a signature.");
  const signature = bs58.encode(signed.signatures[0]);
  const bytes = signed.serialize();
  // Journal before transport. Never automatically issue a second transfer.
  await save({signature,lastValidBlockHeight,wallet});
  progress("Confirming on devnet…");
  const returned = await rpc.sendRawTransaction(bytes,{skipPreflight:false,preflightCommitment:"confirmed",maxRetries:2});
  check(returned === signature,"Unexpected transaction receipt. Check the signature before retrying.");
  for(let attempt=0;attempt<20;attempt++){
    const state=await reconcile(rpc,{signature,lastValidBlockHeight});
    if(state==="confirmed")return signature;
    check(state==="waiting","Transaction "+state+". Check status before retrying.");
    await new Promise(resolve=>setTimeout(resolve,1500));
  }
  throw new Error("Confirmation is delayed. Check status again.");
}
