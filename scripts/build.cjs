const fs = require("node:fs");
const esbuild = require("esbuild");
for(const f of ["index.html","styles.css","assets"]) fs.cpSync(f,"dist/"+f,{recursive:true});
esbuild.build({entryPoints:["app.js"],bundle:true,outdir:"dist",minify:true,format:"esm",splitting:true,
  platform:"browser",target:"es2022",inject:["scripts/shim.mjs"],define:{global:"globalThis","process.env.NODE_ENV":'"production"'},
  logLevel:"info",dropLabels:["DEBUG"],pure:["console.log","console.info","console.debug"]}).catch(()=>process.exitCode=1);
