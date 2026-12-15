const {createPublicKey,verify} = require("node:crypto");
const {createClient} = require("@supabase/supabase-js");
const {PublicKey} = require("@solana/web3.js");
const table="pingy_devnet_chat";
module.exports=async function chat(req,res) {
  res.setHeader("Cache-Control","no-store");
  const error=(code,message)=>res.status(code).json({error:message});
  const origin=(process.env.PINGY_PUBLIC_ORIGIN || "").replace(/\/$/,"");
  const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url || !key || !origin) return error(503,"Chat storage unavailable.");
  try {
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    if(req.method==="GET"){
      const id=req.query.id;
      if(typeof id!=="string" || !/^p[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(id)) return error(400,"Invalid room.");
      const {data,error:failure}=await db.from(table).select("wallet,text,created_at").eq("room",id)
        .order("created_at",{ascending:false}).limit(100);
      if(failure) throw failure;
      return res.status(200).json({messages:data.reverse()});
    }
    if(req.method!=="POST") return error(405,"Use GET or POST.");
    if(process.env.PINGY_ENABLE_DEVNET!=="true" || req.headers.origin!==origin) return error(403,"Devnet posting disabled.");
    if(!req.headers["content-type"]?.startsWith("application/json") || Number(req.headers["content-length"])>4096)
      return error(400,"Expected a short JSON message.");
    const {chatPayload}=await import("../lib/chat.mjs");
    const {id,wallet,text,time,signature}=req.body || {};
    try {
      const data=chatPayload(origin,{id,wallet,text,time});
      const publicKey=createPublicKey({type:"spki",format:"der",key:Buffer.concat([
        Buffer.from("302a300506032b6570032100","hex"),new PublicKey(wallet).toBuffer()])});
      if(typeof signature!=="string" || signature.length!==88)return error(400,"A wallet signature is required.");
      const sig=Buffer.from(signature,"base64");
      if(sig.length!==64 || sig.toString("base64")!==signature || !verify(null,data,publicKey,sig))
        return error(403,"The wallet signature did not match.");
    } catch {return error(400,"Invalid or expired chat message.");}
    const result=await db.from(table).upsert({room:id,wallet,text,signed_at:time,signature},
      {onConflict:"signature",ignoreDuplicates:true});
    if(result.error?.code==="23505")return error(429,"Wait a few seconds before sending again.");
    if(result.error?.code==="23503")return error(404,"Room not found.");
    if(result.error)throw result.error;
    return res.status(200).json({ok:true});
  } catch {return error(503,"Chat storage is temporarily unavailable.");}
};
