import {get,set,del} from "idb-keyval";
import {Buffer} from "buffer";
import bs58 from "bs58";
import {PublicKey,Keypair} from "@solana/web3.js";
import {addresses,check,disc,PINGY,str,sizes,verifyRoom,uriFor} from "./room.mjs";
import {send,reconcile,verifyDevnet,commonKeys,lookupIxs,launchIxs} from "./transactions.mjs";

export async function json(url,opts={}) {
  const response=await fetch(url,{signal:AbortSignal.timeout(18000),...opts});
  const result=await response.json();
  check(response.ok,result.error || "Pingy is unavailable right now.");
  return result;
}
export async function loadSettings(rpc) {
  const settings=await json("/api/runtime-config");
  if (!settings.storage || !settings.origin) return {message:"Preview only. Devnet room storage is not connected."};
  check(settings.origin===location.origin,"Preview only. Open the configured Pingy site for devnet.");
  check(uriFor(settings.origin,"p"+"x".repeat(44)).length<=108,"Use a shorter public origin for devnet metadata.");
  await Promise.all([verifyDevnet(rpc),json("/api/rooms")]);
  if(!settings.table) return {...settings,enabled:false,message:"Preview only. The shared devnet address table needs setup."};
  const {value}=await rpc.getAddressLookupTable(new PublicKey(settings.table));
  check(value?.isActive(),"Preview only. Check the devnet address table.");
  return {...settings,message:settings.enabled ? "Solana devnet · Test SOL only · Mainnet disabled" : "Devnet read-only · No new transactions"};
}
export async function setupTable(rpc,wallet,origin) {
  const id="p"+"x".repeat(44);
  const ixs=await launchIxs(id,{creator:wallet,name:"Setup",symbol:"TEST",mode:"spawn"},uriFor(origin,id),
    Keypair.generate().publicKey,{minimum:1,spend:1});
  const keys=commonKeys(ixs);
  return {...lookupIxs(new PublicKey(wallet),await rpc.getSlot("finalized"),keys),
    rent:await rpc.getMinimumBalanceForRentExemption(56+32*keys.length)};
}
function decodeDeposit(pubkey,account,prefix,live){
  const b=Buffer.from(account.data), pos=prefix.length;
  check(b.length===sizes.deposit && b.subarray(0,pos).equals(prefix) && account.owner.equals(PINGY),"Deposit mismatch.");
  const user=new PublicKey(b.subarray(pos,pos+32)).toBase58();
  const status=["pending","approved","revoked","rejected","withdrawn","converted"][b[pos+32]];
  const refund=Number(b.readBigUInt64LE(pos+34)), allocated=Number(b.readBigUInt64LE(pos+42));
  const total=refund+allocated;
  const withdrawable=live && allocated ? 0 : total;
  return {user,status,allocated_lamports:allocated,refundable_lamports:refund,committed_lamports:total,
    committed_sol:total/1e9,withdrawable_lamports:withdrawable,withdrawable_sol:withdrawable/1e9,escrow_sol:total/1e9,
    allocated_sol:allocated/1e9,refundable_sol:refund/1e9,deposit_pda:pubkey.toBase58()};
}
export function claimAmount(s,row) {
  if(!s?.live || !row?.allocated_lamports || row.status!=="approved") return 0n;
  return s.claims+1===s.count ? s.tokens-s.claimed : s.tokens*BigInt(row.allocated_lamports)/BigInt(s.allocated);
}
export async function walletPositions(rpc,rooms,wallet) {
  // Fetch only this wallet's deposit PDAs together with their matching
  // receipts. A spent allocation must never be offered as a SOL refund.
  const positions=Object.create(null);
  const list=rooms.filter(r=>r.draft.mode==="spawn");
  const discriminator=await disc("account:Deposit");
  for(let i=0;i<list.length;i+=32) {
    const batch=list.slice(i,i+32);
    const keys=await Promise.all(batch.map(r=>addresses(r.id,wallet)));
    const infos=await rpc.getMultipleAccountsInfo(keys.flatMap(k=>[k.thread,k.receipt,k.deposit]),"confirmed");
    await Promise.all(batch.map(async (r,j)=>{
      const [thread,receipt,account]=infos.slice(j*3,j*3+3);
      if(!account) return;
      const s=await verifyRoom(r.id,r.draft,r.uri,[thread,receipt]);
      const row=decodeDeposit(keys[j].deposit,account,Buffer.concat([discriminator,str(r.id)]),s.live);
      check(row.user===wallet,"Deposit wallet mismatch.");
      positions[r.id]={...row,threadId:r.id,live:s.live,claimable:claimAmount(s,row)};
    }));
  }
  return positions;
}
export async function fetchState(rpc,room) {
  const {id,draft:d,uri}=room;
  const {thread,receipt}=await addresses(id);
  const result=await rpc.getMultipleAccountsInfoAndContext([thread,receipt],"confirmed");
  const data=await verifyRoom(id,d,uri,result.value);
  const byWallet=Object.create(null),approvedWallets=[],pendingWallets=[];
  if(d.mode==="spawn") {
    const prefix=Buffer.concat([await disc("account:Deposit"),str(id)]);
    const accounts=await rpc.getProgramAccounts(PINGY,{commitment:"confirmed",minContextSlot:result.context.slot,
      filters:[{dataSize:sizes.deposit},{memcmp:{offset:0,bytes:bs58.encode(prefix)}}]});
    for(const {pubkey,account} of accounts){
      const row=decodeDeposit(pubkey,account,prefix,data.live);
      const {user,status,allocated_lamports:allocated}=row;
      byWallet[user]=row;
      if(status==="approved" && allocated>0) approvedWallets.push(user);
      if(status==="pending") pendingWallets.push(user);
    }
    if(!data.live) check(approvedWallets.length===data.count && approvedWallets.reduce((n,w)=>n+byWallet[w].allocated_lamports,0)===data.allocated,
      "Room changed while loading. Refresh progress.");
  }
  return {...data,byWallet,approvedWallets,pendingWallets,admin:d.creator,approverWallets:[d.creator],
    approved_count:data.count,total_allocated_lamports:data.allocated,spawn_target_lamports:d.target,
    min_approved_wallets:d.wallets,max_wallet_share_bps:d.bps,total_escrow_lamports:data.escrow};
}

const key="pingy.devnet.pending.v2";
export const pending=()=>get(key);
export const saveDraft=draft=>set("pingy.devnet.draft",draft);
export const readDraft=()=>get("pingy.devnet.draft");
export const clearDraft=()=>del("pingy.devnet.draft");
async function complete(record) {
  if(record.draft) {
    await json("/api/rooms",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({id:record.id,draft:record.draft})});
    await clearDraft();
  }
  await del(key);
  return record;
}
function exclusive(fn) {
  return navigator.locks ? navigator.locks.request(key,{ifAvailable:true},lock=>{
    check(lock,"Another tab is using the wallet."); return fn();
  }) : fn();
}
export async function recover(rpc) {
  return exclusive(async()=>{
    const record=await pending();
    if(!record) return null;
    const state=await reconcile(rpc,record);
    if(state==="confirmed") return complete(record);
    check(state!=="waiting","Waiting for devnet confirmation. Check again before retrying.");
    if(state==="expired" && record.draft) {
      const {thread}=await addresses(record.id);
      if(await rpc.getAccountInfo(thread,"confirmed")) return complete(record);
    }
    await del(key);
    throw Error("Transaction "+state+". Review the latest balances before trying again.");
  });
}
export function submit(options,context) {
  return exclusive(async()=>{
    check(!await pending(),"Check your previous transaction first.");
    let record;
    await send({...options,save:async receipt=>{
      record={...context,...receipt};
      await set(key,record);
    }});
    return complete(record);
  });
}
