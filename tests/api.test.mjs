import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {generateKeyPairSync,sign} from "node:crypto";
import {PublicKey} from "@solana/web3.js";
import {fixture,origin,randomKey,deposit} from "./fixture.mjs";
import {PINGY,DEVNET,addresses} from "../lib/room.mjs";
import {walletPositions} from "../lib/client.mjs";
import {chatPayload} from "../lib/chat.mjs";
import chat from "../api/chat.js";
import rooms from "../api/rooms.js";
import settings from "../api/runtime-config.js";

function call(handler,method,body={},query={},headers={}) {
  return new Promise((resolve,reject)=>{
    const result={headers:{}};
    const res={setHeader:(k,v)=>result.headers[k]=v,status:n=>{result.code=n;return res;},
      json:data=>resolve({...result,data}),send:data=>resolve({...result,data})};
    Promise.resolve(handler({method,body,query,headers:{origin,"content-type":"application/json",...headers}},res)).catch(reject);
  });
}

test("room publication, signed chat and public assets against isolated RPC and storage",async t=>{
  const f=await fixture();
  const posts=[],messages=[];
  let genesis=DEVNET,match=false;
  const local=createServer(async(req,res)=>{
    const url=new URL(req.url,"http://localhost");
    const out=data=>{res.setHeader("Content-Type","application/json");res.end(JSON.stringify(data));};
    const parts=[];
    for await(const chunk of req)parts.push(chunk);
    const body=parts.length ? JSON.parse(Buffer.concat(parts)) : null;
    if(url.pathname==="/rpc"){
      const value=f.accounts.map(a=>({owner:a.owner.toString(),lamports:1000000,executable:false,
        data:[a.data.toString("base64"),"base64"],rentEpoch:0}));
      const result=body.method==="getGenesisHash"?genesis:{context:{slot:50},value:match?value:[null,null]};
      return out({jsonrpc:"2.0",id:body.id,result});
    }
    if(url.pathname==="/rest/v1/pingy_devnet_chat"){
      if(req.method==="POST")messages.push(body);
      return out(messages);
    }
    if(url.pathname==="/rest/v1/pingy_devnet_rooms"){
      if(req.method==="POST")posts.push(body);
      return out(posts);
    }
    res.writeHead(404).end();
  });
  await new Promise(resolve=>local.listen(0,"127.0.0.1",resolve));
  t.after(()=>local.close());
  const url="http://127.0.0.1:"+local.address().port;
  const data={draft:f.draft,id:f.id};
  Object.assign(process.env,{SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:"server-only-test-value",PINGY_PUBLIC_ORIGIN:origin,
    PINGY_SERVER_RPC:url+"/rpc",PINGY_ENABLE_DEVNET:"false",PINGY_DEVNET_TABLE:randomKey().toString()});
  const config=await call(settings,"GET");
  assert.equal(config.data.enabled,false);
  assert.ok(!JSON.stringify(config).includes("server-only-test-value"));
  assert.equal((await call(rooms,"POST",data)).code,403);
  process.env.PINGY_ENABLE_DEVNET="true";
  assert.equal((await call(rooms,"POST",data,{},{origin:"https://another.test"})).code,403);
  assert.equal((await call(rooms,"POST",{...data,draft:{...f.draft,description:"changed"}})).code,400);
  assert.equal((await call(rooms,"POST",data)).code,409);
  genesis="unexpected";
  assert.equal((await call(rooms,"POST",data)).code,503);
  assert.equal(posts.length,0);
  genesis=DEVNET;
  match=true;
  assert.equal((await call(rooms,"POST",data)).code,200);
  assert.equal(posts.length,1);
  assert.ok(!posts[0].details.image);
  const read=part=>call(rooms,"GET",{},{id:f.id,part});
  const metadata=await read("metadata");
  assert.equal(metadata.data.name,f.draft.name);
  assert.equal(metadata.data.image,f.uri.replace("metadata","image"));
  assert.equal(metadata.headers["Access-Control-Allow-Origin"],"*");
  const img=await read("image");
  assert.equal(img.headers["Content-Type"],"image/png");
  assert.deepEqual(img.data,Buffer.from(f.draft.image.split(",")[1],"base64"));

  const {privateKey,publicKey}=generateKeyPairSync("ed25519");
  const wallet=new PublicKey(publicKey.export({format:"der",type:"spki"}).subarray(-32)).toString();
  const msg={id:f.id,wallet,text:"Ready to review.",time:Date.now()};
  const signature=sign(null,chatPayload(origin,msg),privateKey).toString("base64");
  assert.equal((await call(chat,"POST",{...msg,signature,text:"rewritten"})).code,403);
  assert.equal((await call(chat,"POST",{...msg,signature,time:msg.time-140000})).code,400);
  assert.equal(messages.length,0);
  assert.equal((await call(chat,"POST",{...msg,signature})).code,200);
  assert.equal((await call(chat,"GET",{},{id:f.id})).data.messages[0].wallet,wallet);
});

test("portfolio shows exact unclaimed shares and removes spent SOL",async()=>{
  const f=await fixture(undefined,true);
  const user=randomKey(),wallet=user.toString();
  const prefix=await addresses(f.id,wallet);
  const data=await deposit(f.id,user,300000000,1,333);
  const rows=await walletPositions({getMultipleAccountsInfo:async keys=>{
    assert.ok(keys[2].equals(prefix.deposit));
    return [...f.accounts,{data,owner:PINGY}];
  }},[f],wallet);
  assert.equal(rows[f.id].withdrawable_lamports,0);
  assert.equal(rows[f.id].claimable,100000000000n);
  assert.equal(rows[f.id].refundable_lamports,333);
});
