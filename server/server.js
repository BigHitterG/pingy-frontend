// Local runner for the exact same static build and handlers as Vercel.
const {createServer} = require("node:http");
const {readFile} = require("node:fs/promises");
const {resolve,extname} = require("node:path");
const root = resolve(__dirname,"../dist");
const routes = new Map([["/api/chat",require("../api/chat")],["/api/rooms",require("../api/rooms")],["/api/runtime-config",require("../api/runtime-config")]]);
createServer(async (req,res) => {
  try {
    const url = new URL(req.url,"http://localhost");
    const handler = routes.get(url.pathname);
    if(handler){
      req.query = Object.fromEntries(url.searchParams);
      res.status = n => {res.statusCode=n; return res;};
      res.json = value => {res.setHeader("Content-Type","application/json"); res.end(JSON.stringify(value));};
      res.send = data => res.end(data);
      if(req.method==="POST") {
        let length=0, parts=[];
        for await (const buf of req) {
          if((length+=buf.length)>3700000) return res.status(413).end();
          parts.push(buf);
        }
        req.body=JSON.parse(Buffer.concat(parts));
      }
      return await handler(req,res);
    }
    const path = resolve(root,"."+(url.pathname==="/"?"/index.html":url.pathname));
    if(!path.startsWith(root+"/")) return res.writeHead(404).end();
    const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml"}[extname(path)];
    if(!mime) return res.writeHead(404).end();
    res.setHeader("Content-Type",mime);
    res.end(await readFile(path));
  } catch { res.writeHead(404).end(); }
}).listen(Number(process.env.PORT || 8787),"127.0.0.1");
