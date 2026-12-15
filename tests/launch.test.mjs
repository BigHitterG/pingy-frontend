import test from "node:test";
import assert from "node:assert/strict";
import {Keypair,PACKET_DATA_SIZE} from "@solana/web3.js";
import {draft,fixture,randomKey,tableFixture,pumpAccounts,deposit} from "./fixture.mjs";
import {verifyRoom,addresses,launchBlock,roomId,lamports,funding,metadata,disc,PUMP,PINGY,DEVNET} from "../lib/room.mjs";
import {actionIx,openIxs,launchIxs,compile,canRetry,send,verifyDevnet} from "../lib/transactions.mjs";
import {fetchState} from "../lib/client.mjs";
import {quoteBuy} from "../lib/pump.mjs";

test("SOL uses decimal precision and fees round in base units",()=>{
  assert.equal(lamports(".29"),290000000);
  assert.equal(lamports("0.000000001"),1);
  for(const bad of ["-1","1.0000000001","1e-5","NaN","101"])assert.throws(()=>lamports(bad));
  assert.deepEqual(funding(200000000,1880000),{setup:1880000,total:200000000,gross:198120000,net:196138800,fee:1981200});
  assert.equal(funding(101).fee,2);
  assert.equal(funding(0,3000).total,3000);
  assert.throws(()=>funding(3001,3000));
});
test("metadata round trip and rules",async()=>{
  for(const bad of [{name:"🪙".repeat(9)},{symbol:"no space"},{wallets:9},{bps:199},{target:1},
    {website:"javascript:bad"},{twitter:"https://x.com.example.com/"},{image:"data:image/svg+xml;base64,AAA"}])
    assert.throws(()=>draft(bad));
  const d=draft({twitter:"@pingy",telegram:"https://t.me/pingy"});
  const {uri,id}=await fixture(d);
  assert.equal(metadata(d,uri).twitter,"https://x.com/pingy");
  assert.equal(metadata(d,uri).image,uri.replace("metadata","image"));
  assert.notEqual(id,await roomId({...d,description:"a different draft"}));
});
test("chain receipt binds mint, owner, configuration, creator and metadata",async()=>{
  const f=await fixture(draft(),true);
  const read=(d=f.draft)=>verifyRoom(f.id,d,f.uri,f.accounts);
  assert.equal((await read()).mint,f.mint.toString());
  for(const changes of [{target:1e9},{wallets:17},{name:"different"},{creator:randomKey().toString()}])
    await assert.rejects(read({...f.draft,...changes}));
  f.accounts[1].owner=randomKey();
  await assert.rejects(read());
});
test("no launch before targets, by a different wallet, or after confirmation",async()=>{
  const f=await fixture(),d=f.draft;
  const s=await verifyRoom(f.id,d,f.uri,f.accounts);
  assert.equal(launchBlock(d,s,d.creator),"");
  for(const alt of [null,{...s,live:true},{...s,count:9},{...s,allocated:d.target-1,escrow:2*d.target}])
    assert.ok(launchBlock(d,alt,d.creator));
  assert.ok(launchBlock(d,s,randomKey().toString()));
});
test("pending SOL does not count and stays refundable after launch",async()=>{
  const f=await fixture(draft(),true), user=randomKey();
  const row=await deposit(f.id,user,0,0,1000);
  const state=await fetchState({getMultipleAccountsInfoAndContext:()=>({value:f.accounts,context:{slot:1}}),
    getProgramAccounts:()=>[{account:{data:row,owner:PINGY},pubkey:randomKey()}]},f);
  assert.equal(state.byWallet[user.toString()].withdrawable_lamports,1000);
  assert.equal(state.approvedWallets.length,0);
});
test("new Anchor layouts use the correct discriminator, fee vault, signer and deposit PDA",async()=>{
  const {id,draft:d,uri}=await fixture();
  const [open,ping]=await openIxs(id,d,uri,5000000);
  const a=await addresses(id,d.creator);
  assert.deepEqual(open.data.subarray(0,8),await disc("global:open_pump_room"));
  assert.equal(open.keys.length,6);
  assert.ok(ping.keys[4].pubkey.equals(a.fee));
  assert.equal(ping.data.readBigUInt64LE(ping.data.length-8),5000000n);
  for(const action of ["approve_user","deny_pending","revoke_approved_user","unping_withdraw","claim_pump"]){
    const ix=await actionIx(action,id,d.creator,{user:d.creator,mint:randomKey()});
    assert.ok(ix.programId.equals(PINGY));
    assert.equal(ix.keys.filter(k=>k.isSigner).length,1);
    assert.ok(ix.keys.some(k=>k.pubkey.equals(a.deposit)));
    assert.deepEqual(ix.data.subarray(0,8),await disc("global:"+action));
  }
});
for(const mode of ["spawn","instant","instant with buy"]){
  test(mode+" · SDK quote and signed v0 transaction fit the packet budget",async()=>{
    const wallet=Keypair.generate(), mint=Keypair.generate();
    const d=draft({creator:wallet.publicKey.toString(),name:"A".repeat(32),symbol:"X".repeat(10),
      ...(mode==="spawn"?{}:{mode:"instant",wallets:0,bps:0,target:0,preset:null,spend:mode==="instant"?0:200000000})});
    const map=await pumpAccounts();
    const quote=await quoteBuy({getAccountInfo:pk=>({data:map.get(pk.toString())})},d);
    const id="p"+"x".repeat(44);
    const ixs=await launchIxs(id,d,"https://"+"x".repeat(100),mint.publicKey,quote);
    assert.ok(ixs[1].programId.equals(PUMP) && ixs[2].programId.equals(PINGY));
    assert.equal(ixs.length,mode==="instant with buy"?5:3);
    if(mode==="spawn"){
      assert.equal(quote.spend,2970000000);
      assert.equal(quote.minimum,95570850162857);
      assert.equal(ixs[2].keys.length,29);
      assert.equal(ixs[2].keys[20].isSigner,false);
      assert.ok(ixs[2].keys[20].pubkey.equals((await addresses(id)).buyer));
    }
    const {tx,size}=compile(wallet.publicKey,ixs,randomKey().toString(),[await tableFixture()]);
    assert.ok(size<=PACKET_DATA_SIZE,"packet size "+size);
    tx.sign([mint,wallet]);
    assert.ok(tx.signatures.every(sig=>sig.some(Boolean)));
  });
}
test("no signature before successful simulation and devnet verification",async()=>{
  const wallet=randomKey().toString();
  let called=0;
  const rpc={getGenesisHash:()=>"wrong",getMultipleAccountsInfo:()=>[{executable:true},{executable:true}]};
  await assert.rejects(verifyDevnet(rpc),/Wrong Solana/);
  rpc.getGenesisHash=()=>DEVNET;
  rpc.getLatestBlockhash=()=>({blockhash:randomKey().toString()});
  rpc.simulateTransaction=()=>({value:{err:"failed"}});
  const provider={publicKey:wallet,signTransaction(){called++;}};
  await assert.rejects(send({rpc,provider,wallet,ixs:[await actionIx("unping_withdraw","test",wallet)],progress(){}}),/simulation failed/);
  assert.equal(called,0);
});
test("ambiguous submissions remain pending until resolved",()=>{
  assert.equal(canRetry(null,100,100),"waiting");
  assert.equal(canRetry(null,101,100),"expired");
  assert.equal(canRetry({confirmationStatus:"processed"},101,100),"waiting");
  assert.equal(canRetry({confirmationStatus:"confirmed",err:{}},1,100),"failed");
  assert.equal(canRetry({confirmationStatus:"finalized"},101,100),"confirmed");
});
