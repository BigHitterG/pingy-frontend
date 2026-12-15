const {createClient} = require("@supabase/supabase-js");
const {Connection,clusterApiUrl} = require("@solana/web3.js");
const table = "pingy_devnet_rooms";
const columns = "id,created_at,details,uri,has_banner";
const idPattern = /^p[1-9A-HJ-NP-Za-km-z]{32,44}$/;

module.exports = async function rooms(req,res) {
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  const error = (code,message) => res.status(code).json({error:message});
  const origin = (process.env.PINGY_PUBLIC_ORIGIN || "").replace(/\/$/,"");
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url || !key || !origin) return error(503,"Devnet room storage is not connected.");
  try {
    const {addresses,normalizeDraft,roomId,uriFor,verifyRoom,metadata,DEVNET} = await import("../lib/room.mjs");
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    if(req.method === "POST") {
      if(process.env.PINGY_ENABLE_DEVNET !== "true") return error(403,"Devnet publishing is disabled.");
      if(req.headers.origin && req.headers.origin !== origin) return error(403,"Use the configured Pingy site.");
      if(!req.headers["content-type"]?.startsWith("application/json")) return error(415,"Expected JSON.");
      if(Number(req.headers["content-length"]) > 3700000) return error(413,"Choose smaller images.");
      let d;
      try { d=normalizeDraft(req.body?.draft); } catch {return error(400,"Invalid room details.");}
      const id = await roomId(d);
      if(id !== req.body.id) return error(400,"Room identifier does not match its content.");
      const uri = uriFor(origin,id);
      const rpc = new Connection(process.env.PINGY_SERVER_RPC || clusterApiUrl("devnet"),"confirmed");
      const {thread,receipt} = await addresses(id);
      const [genesis,accounts] = await Promise.all([rpc.getGenesisHash(),rpc.getMultipleAccountsInfo([thread,receipt])]);
      if(genesis !== DEVNET) return error(503,"Devnet RPC required.");
      try {await verifyRoom(id,d,uri,accounts);} catch {return error(409,"Waiting for matching devnet accounts. Check status again.");}
      const {image,banner,...details} = d;
      const result = await db.from(table).upsert({id,uri,details,image,banner,has_banner:!!banner},{onConflict:"id",ignoreDuplicates:true});
      if(result.error) throw result.error;
      return res.status(200).json({id});
    }
    if(req.method !== "GET") return error(405,"Use GET or POST.");
    const {id,part,before} = req.query;
    if(id !== undefined && (typeof id !== "string" || !idPattern.test(id))) return error(400,"Invalid room.");
    if(part) {
      if(!id || !["metadata","image","banner"].includes(part)) return error(400,"Invalid asset.");
      const {data,error:failure} = await db.from(table).select(part==="metadata"?columns:part).eq("id",id).maybeSingle();
      if(failure) throw failure;
      if(!data) return error(404,"Unknown room.");
      res.setHeader("Cache-Control","public,max-age=31536000,immutable");
      res.setHeader("Access-Control-Allow-Origin","*");
      if(part==="metadata") return res.status(200).json(metadata({...data.details,banner:data.has_banner},data.uri));
      const file = data[part];
      if(!file) return error(404,"No asset.");
      res.setHeader("Content-Type",file.slice(5,file.indexOf(";")));
      res.setHeader("Content-Security-Policy","default-src 'none'; sandbox");
      return res.status(200).send(Buffer.from(file.slice(file.indexOf(",")+1),"base64"));
    }
    let query = db.from(table).select(columns).order("created_at",{ascending:false}).limit(60);
    if(id) query = query.eq("id",id);
    if(before && typeof before==="string" && Number.isFinite(Date.parse(before))) query = query.lt("created_at",before);
    const {data,error:failure} = await query;
    if(failure) throw failure;
    return res.status(200).json({rooms:data});
  } catch (err) {
    console.error("Room service failed",err.code || err.name);
    return error(503,"Room service unavailable. Retry without signing again.");
  }
};
