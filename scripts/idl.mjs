// Match Anchor's generated IDL with no separate global CLI install.
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";
import {writeFileSync} from "node:fs";
const raw=execFileSync("cargo",["test","--locked","--features","idl-build","__anchor_private_print_idl","--","--show-output"],{
  cwd:"program",encoding:"utf8",env:{...process.env,ANCHOR_IDL_BUILD_PROGRAM_PATH:resolve("program/programs/pingy_spawn")},
  stdio:["ignore","pipe","inherit"]});
const blocks=kind=>Array.from(raw.matchAll(new RegExp("--- IDL begin "+kind+" ---([\\s\\S]*?)--- IDL end "+kind+" ---","g")),
  m=>JSON.parse(m[1].replace(/pingy_spawn::(?:pump::)?/g,"")));
const [idl]=blocks("program");
idl.address=JSON.parse(blocks("address")[0]);
idl.errors=blocks("errors")[0];
const events=blocks("event").sort((a,b)=>a.event.name.localeCompare(b.event.name));
idl.events=events.map(e=>e.event);
idl.types.push(...events.flatMap(e=>e.types));
if(!idl.address || !idl.errors || !idl.events.length)throw Error("Incomplete IDL");
writeFileSync("idl/pingy_spawn.json",JSON.stringify(idl,null,2)+"\n");
