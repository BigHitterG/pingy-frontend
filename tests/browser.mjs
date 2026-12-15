// Hermetic Chromium flow: no requests leave the browser. The test key exists
// only in memory and signs only transactions constructed in this local test.
import {chromium} from "playwright-core";
import {Keypair,VersionedTransaction,AddressLookupTableProgram} from "@solana/web3.js";
import {createPrivateKey,sign} from "node:crypto";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import bs58 from "bs58";
import {fixture,randomKey,pumpAccounts,origin,tableFixture,deposit} from "./fixture.mjs";
import {PINGY,DEVNET,addresses} from "../lib/room.mjs";

const wallet=Keypair.generate(), creator=wallet.publicKey.toString();
const table=await tableFixture();
const lookup=Buffer.concat([Buffer.alloc(56),...table.state.addresses.map(k=>k.toBuffer())]);
lookup.writeUInt32LE(1);
lookup.writeBigUInt64LE(2n**64n-1n,4);
const map=await pumpAccounts();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
try {
for(const mode of ["spawn","instant"]){
 const chain=process.env.PINGY_LOCAL_CHAIN==="1" ? (await import("./browser-chain.mjs")).localChain(wallet,table,lookup,map) : null;
 const messages=[];
 const page=await browser.newPage({viewport:mode==="spawn"?{width:390,height:844}:{width:1280,height:800}});
 const errors=[];
 let room=null,ready=false,launched=false,failPublish=true,sends=0,attempts=0;
 const pubkeys=[wallet.publicKey,...Array.from({length:9},randomKey)];
 const fakeAccount=(data=Buffer.alloc(0),owner=PINGY,executable=false)=>({owner:owner.toString(),lamports:2000000,
   data:[data.toString("base64"),"base64"],executable,rentEpoch:0});
 const context=value=>({context:{slot:200},value});
 async function rpc({method,params}){
   if(chain){
     const result=await chain.request(method,params,room);
     if(method==="sendTransaction"){
       sends++;
       if(VersionedTransaction.deserialize(Buffer.from(params[0],"base64")).signatures.length===2)launched=true;
     }
     return result;
   }
   if(method==="getGenesisHash")return DEVNET;
   if(method==="getMultipleAccounts"){
     if(params[0][0]===PINGY.toString()) return context([fakeAccount(undefined,PINGY,true),fakeAccount(undefined,PINGY,true)]);
     const {accounts}=await fixture(room.draft,launched,ready?room.draft.wallets:0,ready?room.draft.target:0);
     return context(accounts.map(a=>fakeAccount(a.data)));
   }
   if(method==="getAccountInfo"){
     const id=params[0];
     if(id===table.key.toString())return context(fakeAccount(lookup,AddressLookupTableProgram.programId));
     return context(map.has(id)?fakeAccount(map.get(id)):null);
   }
   if(method==="getMinimumBalanceForRentExemption")return 890880+params[0]*6960;
   if(method==="getLatestBlockhash")return context({blockhash:randomKey().toString(),lastValidBlockHeight:400});
   if(method==="getProgramAccounts"){
     if(!ready)return [];
     return Promise.all(pubkeys.map(async k=>({pubkey:(await addresses(room.id,k)).deposit.toString(),
       account:fakeAccount(await deposit(room.id,k,300000000))})));
   }
   if(method==="getBalance")return context(10e9);
   if(method==="simulateTransaction")return context({err:null,logs:[],accounts:[{...fakeAccount(),lamports:9800000000}]});
   if(method==="sendTransaction"){
     const tx=VersionedTransaction.deserialize(Buffer.from(params[0],"base64"));
     assert.ok(tx.signatures.every(sig=>sig.some(Boolean)));
     sends++;
     if(tx.signatures.length===2)launched=true;
     return bs58.encode(tx.signatures[0]);
   }
   if(method==="getSignatureStatuses")return context([{slot:198,confirmations:1,err:null,confirmationStatus:"confirmed"}]);
   throw Error("Unexpected request "+method);
 }
 await page.route("**/*",async route=>{
   try{
     const req=route.request(), url=new URL(req.url());
     if(url.hostname==="api.devnet.solana.com"){
       const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"POST,OPTIONS"};
       if(req.method()==="OPTIONS")return route.fulfill({status:204,headers});
       const call=req.postDataJSON();
       const result=await rpc(call);
       return route.fulfill({json:{jsonrpc:"2.0",id:call.id,result},headers});
     }
     assert.equal(url.origin,origin);
     if(url.pathname==="/api/runtime-config")return route.fulfill({json:{origin,table:table.key.toString(),enabled:true,storage:true}});
     if(url.pathname==="/api/chat"){
       if(req.method()==="POST")messages.push({...req.postDataJSON(),created_at:new Date().toISOString()});
       return route.fulfill({json:{messages}});
     }
     if(url.pathname==="/api/rooms"){
       if(req.method()==="POST"){
         if(failPublish){failPublish=false;return route.fulfill({status:503,json:{error:"offline"}});}
         room=req.postDataJSON();
         return route.fulfill({json:{id:room.id}});
       }
       if(url.searchParams.get("part")==="image")return route.fulfill({path:"assets/IMG_1566.png"});
       return route.fulfill({json:{rooms:room?[{id:room.id,details:room.draft,uri:(await fixture(room.draft)).uri,created_at:new Date().toISOString()}]:[]}});
     }
     return route.fulfill({path:"dist"+(url.pathname==="/"?"/index.html":url.pathname)});
   }catch(e){errors.push(String(e));return route.abort();}
 });
 page.on("pageerror",e=>errors.push(e.stack));
 page.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,250));});
 page.setDefaultTimeout(6000);
 await page.exposeFunction("localSign",bytes=>{
   attempts++;
   if(attempts===1)return null;
   const tx=VersionedTransaction.deserialize(Uint8Array.from(bytes));
   tx.sign([wallet]);
   return Array.from(tx.signatures[0]);
 });
 await page.exposeFunction("localMessage",bytes=>{
   const key=createPrivateKey({format:"der",type:"pkcs8",key:Buffer.concat([Buffer.from("302e020100300506032b657004220420","hex"),
     Buffer.from(wallet.secretKey.subarray(0,32))])});
   return Array.from(sign(null,Buffer.from(bytes),key));
 });
 await page.addInitScript(pk=>{
   const key={toBase58:()=>pk,toString:()=>pk};
   window.phantom={solana:{isPhantom:true,isConnected:true,publicKey:key,connect:async()=>({publicKey:key}),
     async signMessage(bytes){return {signature:Uint8Array.from(await window.localMessage(Array.from(bytes)))};},
     async signTransaction(tx){
       const sig=await window.localSign(Array.from(tx.serialize()));
       if(!sig)throw new Error("rejected");
       tx.signatures[0]=Uint8Array.from(sig);
       return tx;
     }}};
 },creator);
 try{
   await page.goto(origin);
   await page.waitForFunction(()=>document.querySelector("#onchainBannerText").textContent.includes("Mainnet disabled"));
   await page.click("#spawnCoinTabBtn");
   await page.selectOption("#newLaunchMode",mode);
   await page.fill("#newName","Garden Token");
   await page.fill("#newTicker","PLANT");
   await page.fill("#newCommit","0.15");
   await page.setInputFiles("#newImg",{name:"image.png",mimeType:"image/png",buffer:await readFile("assets/IMG_1566.png")});
   await page.waitForSelector("#newImgPreview img");
   await page.click("#createCoinBtn");
   await page.waitForSelector("#reviewDialog");
   if(process.env.PINGY_SCREENSHOTS)await page.screenshot({path:"/tmp/"+mode+"-review.png"});
   await page.click("#reviewConfirm");
   await page.waitForFunction(()=>document.querySelector("#reviewStatus").textContent.includes("cancelled"));
   assert.equal(sends,0);
   await page.click("#reviewConfirm");
   await page.waitForSelector("#recoverTx",{state:"visible"});
   assert.equal(sends,1);
   await page.reload();
   await page.click("#recoverTx");
   await page.waitForSelector("#roomTitle");
   assert.equal(sends,1);
   if(mode==="spawn"){
     assert.equal(await page.isVisible("#pumpLaunchBtn"),false);
     if(chain){
       await page.click("#roomPingDockBtn");
       await page.fill("#pingAmount","0.05");
       await page.click("#pingConfirm");
       await page.waitForSelector("#pingBack",{state:"hidden"});
       assert.equal(sends,2);
       await chain.populate(room.id);
       await page.click("#refreshExternalStatusBtn");
       await page.waitForFunction(()=>document.querySelector("#manageBtn").textContent.includes("1 pending"));
       await page.click("#manageBtn");
       await page.fill("#msgInput","Please review this wallet.");
       await page.click("#sendBtn");
       await page.waitForSelector("#chatBox .msg");
       assert.equal(messages.length,1);
       await page.locator("#pendingList").getByText("approve",{exact:true}).click();
       await page.click("#reviewConfirm");
       await page.waitForSelector("#reviewDialog",{state:"hidden"});
       await page.click("#roomContextToggleBtn");
       assert.equal(sends,3);
     }else{
       ready=true;
       await page.click("#refreshExternalStatusBtn");
     }
   }
   if(process.env.PINGY_SCREENSHOTS)await page.screenshot({path:"/tmp/"+mode+"-room.png"});
   await page.waitForSelector("#pumpLaunchBtn");
   assert.equal(await page.textContent("#roomPingDockBtn"),"review Pump.fun launch");
   await page.click("#roomPingDockBtn");
   await page.waitForFunction(()=>document.querySelector("#reviewTitle").textContent.includes("Pump.fun"));
   assert.match(await page.textContent("#reviewDetails"),/Estimated debit/);
   if(process.env.PINGY_SCREENSHOTS)await page.screenshot({path:"/tmp/"+mode+"-launch.png"});
   await page.click("#reviewConfirm");
   await page.waitForSelector("#tokenAddrPill");
   if(process.env.PINGY_SCREENSHOTS)await page.screenshot({path:"/tmp/"+mode+"-live.png"});
   assert.equal(launched,true);
   assert.equal(sends,chain&&mode==="spawn"?4:2);
   assert.equal(await page.isVisible("#claimSpawnBtn"),mode==="spawn");
   assert.equal(await page.isVisible("#pumpLaunchBtn"),false);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await page.reload();
   await page.waitForSelector("#tokenAddrPill");
   assert.equal(await page.isVisible("#pumpLaunchBtn"),false);
   if(mode==="spawn"){
     assert.equal(await page.textContent("#roomPingDockBtn"),"claim tokens");
     await page.click("#roomPingDockBtn");
     await page.click("#reviewConfirm");
     await page.waitForSelector("#reviewDialog",{state:"hidden"});
     assert.equal(sends,chain?5:3);
     if(chain)await page.waitForSelector("#claimSpawnBtn",{state:"hidden"});
   }
   assert.deepEqual(errors,[]);
   console.log(mode,chain?"with Pingy SBF":"with simulated RPC","passed: reject, sign, publish retry, review, launch, reload, claim visibility");
 }catch(err){
   console.error(errors, (await page.locator("body").innerText()).slice(0,2000));
   throw err;
 }finally{await page.close();}
}
}finally{await browser.close();}
