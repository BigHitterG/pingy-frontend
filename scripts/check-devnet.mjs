// Read-only infrastructure check. No wallet, signatures, secret output or writes.
import {Connection,clusterApiUrl,Keypair,PACKET_DATA_SIZE,PublicKey} from "@solana/web3.js";
import {check,uriFor} from "../lib/room.mjs";
import {verifyDevnet,compile,launchIxs} from "../lib/transactions.mjs";
import {quoteBuy} from "../lib/pump.mjs";

async function run(){
  const origin=(process.env.PINGY_PUBLIC_ORIGIN||"").replace(/\/$/,"");
  const id="p"+"x".repeat(44);
  check(origin,"Set PINGY_PUBLIC_ORIGIN to the deployed HTTPS origin.");
  const uri=uriFor(origin,id);
  check(uri.length<=108,"The metadata address exceeds the tested launch packet budget.");
  async function read(path) {
    const res=await fetch(origin+path,{signal:AbortSignal.timeout(15000),redirect:"error"});
    check(res.ok,"Could not read "+path+" (HTTP "+res.status+").");
    return res.json();
  }
  const settings=await read("/api/runtime-config");
  check(settings.origin===origin && settings.storage,"Check the deployment origin and server-side storage variables.");
  const [list,chat]=await Promise.all([read("/api/rooms"),read("/api/chat?id="+id)]);
  check(Array.isArray(list.rooms) && Array.isArray(chat.messages),"Missing room or chat tables.");
  console.log("Public site and database reads passed.");
  const rpc=new Connection(clusterApiUrl("devnet"),"confirmed");
  await verifyDevnet(rpc);
  console.log("Devnet genesis and program accounts passed. Confirm deployed Pingy bytecode separately.");
  check(settings.table,"Prepare the devnet table in Pingy and set PINGY_DEVNET_TABLE.");
  const {value:table}=await rpc.getAddressLookupTable(new PublicKey(settings.table));
  check(table?.isActive(),"Shared address table is unavailable.");
  for(const mode of ["spawn","instant"]) {
    const payer=Keypair.generate().publicKey, mint=Keypair.generate().publicKey;
    const d={mode,creator:payer.toString(),spend:100000000,target:3000000000,name:"P".repeat(32),symbol:"T".repeat(10)};
    const quote=await quoteBuy(rpc,d);
    const instructions=await launchIxs(id,d,uri,mint,quote);
    const {size}=compile(payer,instructions,PublicKey.default.toString(),[table]);
    check(size<=PACKET_DATA_SIZE,"Address table does not cover the current "+mode+" launch.");
    console.log(mode+" quote and transaction layout passed ("+size+" bytes).");
  }
  console.log(settings.enabled ? "Devnet is enabled. Wallet acceptance testing still required." :
    "Devnet writes remain disabled. No transactions were sent.");
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
