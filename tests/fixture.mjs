import {Keypair, PublicKey,AddressLookupTableAccount} from "@solana/web3.js";
import {PUMP_SDK, GLOBAL_PDA, PUMP_FEE_CONFIG_PDA} from "@pump-fun/pump-sdk";
import BN from "bn.js";
import {normalizeDraft,sha,disc,createDigest,sizes,str,uint,roomId,uriFor,PINGY} from "../lib/room.mjs";
import {launchIxs,commonKeys} from "../lib/transactions.mjs";

export const origin="https://pingy.test";
export const randomKey=()=>Keypair.generate().publicKey;
export const image="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+sL3YAAAAASUVORK5CYII=";
export const draft=(overrides={})=>normalizeDraft({creator:randomKey().toString(),name:"Pingy",symbol:"TEST",mode:"spawn",
  preset:"fast",wallets:10,target:3000000000,bps:1000,spend:0,nonce:crypto.randomUUID(),image,...overrides});
export async function fixture(d=draft(),live=false,count=d.wallets,allocated=d.target){
  const id=await roomId(d);
  const uri=uriFor(origin,id);
  const mint=live?randomKey():PublicKey.default;
  const thread=Buffer.alloc(sizes.thread);
  Buffer.concat([await disc("account:Thread"),str(id),new PublicKey(d.creator).toBuffer(),
    Buffer.from([Number(live),0,d.mode==="spawn"?2:3]),uint(0,4),uint(count,4),uint(allocated,8),uint(live?0:allocated,8),
    uint(d.wallets,4),uint(d.target,8),uint(d.bps,2)]).copy(thread);
  const receipt=Buffer.concat([await disc("account:PumpReceipt"),await createDigest(d,uri),mint.toBuffer(),
    uint(live && d.target?1000000000000:0,8),uint(0,8),uint(0,4),uint(live?1700000000:0,8)]);
  return {id,draft:d,uri,accounts:[thread,receipt].map(data=>({data,owner:PINGY})),mint};
}
export async function tableFixture(){
  const {id,draft:d,uri}=await fixture();
  const ixs=await launchIxs(id,d,uri,randomKey(),{spend:2970000000,minimum:500});
  return new AddressLookupTableAccount({key:randomKey(), state:{addresses:commonKeys(ixs),deactivationSlot:2n**64n-1n}});
}
export async function pumpAccounts(){
  const {offlinePumpProgram:p}=PUMP_SDK;
  const bn=n=>new BN(n);
  const global={};
  for(const {name,type} of p.idl.types.find(t=>t.name==="global").type.fields)
    global[name]=type==="bool"?false:type==="pubkey"?randomKey():type.array?Array.from({length:type.array[1]},randomKey):bn(0);
  Object.assign(global,{initialized:true,createV2Enabled:true,initialVirtualSolReserves:bn(30000000000),
    initialVirtualTokenReserves:bn(1073000000000000),initialRealTokenReserves:bn(793100000000000),tokenTotalSupply:bn(1e15)});
  const fees={lpFeeBps:bn(0),protocolFeeBps:bn(95),creatorFeeBps:bn(30)};
  const feeConfig={admin:randomKey(),bump:1,flatFees:fees,feeTiers:[{marketCapLamportsThreshold:bn(0),fees}],
    stableFeeTiers:[],exoticFlatFees:fees};
  // Anchor's convenience encoder uses a 1000-byte buffer. Encode the larger Pump global directly.
  function encode(name,value){
    const {layout,discriminator}=p.coder.accounts.accountLayouts.get(name);
    const data=Buffer.alloc(4096);
    const bytes = Buffer.concat([Buffer.from(discriminator),data.subarray(0,layout.encode(value,data))]);
    return name==="feeConfig" ? Buffer.concat([bytes,Buffer.alloc(2600-bytes.length)]) : bytes;
  }
  return new Map([[GLOBAL_PDA.toString(),encode("global",global)],[PUMP_FEE_CONFIG_PDA.toString(),encode("feeConfig",feeConfig)]]);
}
export async function deposit(id,user,allocated,status=1,refund=0){
  const data=Buffer.alloc(sizes.deposit);
  Buffer.concat([(await sha("account:Deposit")).subarray(0,8),str(id),user.toBuffer(),Buffer.from([status,0]),
    uint(refund,8),uint(allocated,8)]).copy(data);
  return data;
}
