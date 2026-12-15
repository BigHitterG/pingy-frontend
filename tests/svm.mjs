// Runs the compiled Pingy program in memory. No key files, RPC or deployments.
import {LiteSVM,FailedTransactionMetadata} from "litesvm";
import {Keypair,Transaction} from "@solana/web3.js";
import assert from "node:assert/strict";
import {draft,fixture} from "./fixture.mjs";
import {verifyRoom,addresses,PINGY,funding} from "../lib/room.mjs";
import {openIxs,actionIx} from "../lib/transactions.mjs";

const vm=new LiteSVM();
vm.addProgramFromFile(PINGY,"program/target/deploy/pingy_spawn.so");
const creator=Keypair.generate(),member=Keypair.generate();
for(const kp of [creator,member])vm.airdrop(kp.publicKey,10000000000n);
const {id,draft:d,uri}=await fixture(draft({creator:creator.publicKey.toString()}));
const a=await addresses(id,member.publicKey);
function run(wallet,ixs,fail=false){
  vm.expireBlockhash();
  const tx=new Transaction({feePayer:wallet.publicKey,recentBlockhash:vm.latestBlockhash()}).add(...ixs);
  tx.sign(wallet);
  const result=vm.sendTransaction(tx);
  if(result instanceof FailedTransactionMetadata){
    if(!fail)throw Error(result.toString()+"\n"+result.meta().logs().join("\n"));
    return;
  }
  assert.ok(!fail,"Expected program rejection");
}
const read=()=>verifyRoom(id,d,uri,[a.thread,a.receipt].map(pk=>vm.getAccount(pk)));
const action=async(name,wallet,params={},fail=false)=>run(wallet,[await actionIx(name,id,wallet.publicKey,params)],fail);
const user=member.publicKey;
run(creator,await openIxs(id,d,uri,100000000));
assert.equal((await read()).allocated,99000000);
assert.equal((await read()).count,1);
const escrowStart=vm.getBalance(a.escrow);
const feeStart=vm.getBalance(a.fee);
await action("ping_deposit",member,{gross:100000001});
assert.equal(vm.getBalance(a.escrow)-escrowStart,BigInt(funding(100000001).net));
assert.equal(vm.getBalance(a.fee)-feeStart,1000001n);
assert.equal((await read()).count,1);
await action("ping_deposit",member,{gross:300000000},true);
await action("approve_user",member,{user},true);
await action("approve_user",creator,{user});
await action("approve_user",creator,{user},true);
assert.equal((await read()).count,2);
assert.equal((await read()).allocated,198000000);
await action("revoke_approved_user",creator,{user});
assert.equal((await read()).allocated,99000000);
await action("unping_withdraw",member);
assert.equal(vm.getAccount(a.deposit),null);
assert.equal(vm.getBalance(a.escrow),escrowStart);
await action("unping_withdraw",member,{},true);
await action("ping_deposit",member,{gross:100000000});
await action("deny_pending",creator,{user});
await action("approve_user",creator,{user},true);
await action("unping_withdraw",member);
assert.equal(vm.getBalance(a.escrow),escrowStart);
await action("unping_withdraw",creator);
assert.equal((await read()).escrow,0);
assert.equal((await read()).allocated,0);
assert.equal((await read()).count,0);
console.log("Local SBF passed · room setup, deposit, exact fees, cap, authority, approval, revoke, deny, withdrawals, duplicate prevention");

// Exercise the real Pingy program's CPI and claim behavior against a local
// purchase fixture. The Pump program itself must be tested on devnet.
import {PUMP} from "../lib/room.mjs";
import {tableFixture} from "./fixture.mjs";
import {compile,launchIxs} from "../lib/transactions.mjs";
import {AddressLookupTableProgram,PublicKey,SystemProgram} from "@solana/web3.js";
import {TOKEN_2022_PROGRAM_ID as token,MintLayout,AccountLayout,getAssociatedTokenAddressSync} from "@solana/spl-token";
vm.addProgramFromFile(PUMP,"program/target/deploy/purchase_fixture.so");
const table=await tableFixture();
const lookup=Buffer.concat([Buffer.alloc(56),...table.state.addresses.map(k=>k.toBuffer())]);
lookup.writeUInt32LE(1);
lookup.writeBigUInt64LE(2n**64n-1n,4);
function seed(pk,data,owner){
  vm.setAccount(pk,{data,owner,executable:false,lamports:10000000,rentEpoch:0});
}
seed(table.key,lookup,AddressLookupTableProgram.programId);
vm.warpToSlot(20n);
const mint=Keypair.generate();
const mintData=Buffer.alloc(MintLayout.span);
MintLayout.encode({mintAuthorityOption:0,mintAuthority:PublicKey.default,supply:1000000000000000n,decimals:6,
  isInitialized:true,freezeAuthorityOption:0,freezeAuthority:PublicKey.default},mintData);
seed(mint.publicKey,mintData,token);
const launch=async (minimum,fail=false,details=d)=>{
  vm.expireBlockhash();
  const ixs=await launchIxs(id,details,uri,mint.publicKey,{spend:2970000000,minimum});
  const {tx}=compile(creator.publicKey,ixs,vm.latestBlockhash(),[table]);
  tx.sign([creator,mint]);
  const result=vm.sendTransaction(tx);
  if(result instanceof FailedTransactionMetadata) {
    if(!fail)throw Error(result.toString()+"\n"+result.meta().logs().join("\n"));
    return result.meta().logs().join("\n");
  }
  assert.ok(!fail,"Expected launch rejection");
};
const pool=(await launchIxs(id,d,uri,mint.publicKey,{spend:2970000000,minimum:1}))[1].keys;
seed(pool[2].pubkey,Buffer.alloc(0),SystemProgram.programId);
const source=Buffer.alloc(AccountLayout.span);
AccountLayout.encode({mint:mint.publicKey,owner:a.buyer,amount:1000000000000000n,delegateOption:0,delegate:PublicKey.default,
  state:1,isNativeOption:0,isNative:0n,delegatedAmount:0n,closeAuthorityOption:0,closeAuthority:PublicKey.default},source);
seed(pool[3].pubkey,source,token);
await action("ping_deposit",member,{gross:100000000});
const members=Array.from({length:10},()=>Keypair.generate());
for(const kp of members){
  vm.airdrop(kp.publicKey,2000000000n);
  await action("ping_deposit",kp,{gross:303030304});
  if(kp===members.at(-1))assert.match(await launch(1,true),/SpawnTargetNotReached/);
  await action("approve_user",creator,{user:kp.publicKey});
}
assert.equal((await read()).allocated,3000000000);
const base=vm.getBalance(a.escrow),fees=vm.getBalance(a.fee);
assert.match(await launch(1,true,{...d,name:"Changed"}),/InvalidPumpCreate/);
assert.match(await launch(150000000000000,true),/insufficient funds/i);
assert.equal(vm.getBalance(a.escrow),base);
assert.equal(vm.getBalance(a.fee),fees);
assert.equal((await read()).live,false);
await launch(123456789123457);
assert.equal(vm.getBalance(a.fee)-fees,30000000n);
assert.equal(base-vm.getBalance(a.escrow),3000000000n);
assert.equal((await read()).mint,mint.publicKey.toString());
assert.match(await launch(1,true),/SpawnAlreadyClosed/);
await action("unping_withdraw",members[0],{},true);
await action("unping_withdraw",member);
assert.equal((await read()).escrow,0);
let total=0n;
for(const kp of members){
  await action("claim_pump",kp,{mint:mint.publicKey});
  const ata=getAssociatedTokenAddressSync(mint.publicKey,kp.publicKey,false,token);
  const amount=AccountLayout.decode(Buffer.from(vm.getAccount(ata).data)).amount;
  assert.equal(amount,kp===members.at(-1)?12345678912352n:12345678912345n);
  total+=amount;
}
await action("claim_pump",members[0],{mint:mint.publicKey},true);
assert.equal(total,123456789123457n);
assert.equal((await read()).claimed,total);
console.log("Local CPI fixture passed · target, metadata lock, rollback, 10 claims, rounding, duplicate prevention and post-launch refund");
