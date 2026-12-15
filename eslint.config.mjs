import globals from "globals";
export default [
  {files:["app.js","lib/**/*.{mjs,js}","api/*.js","server/*.js","scripts/*.{cjs,mjs}","tests/*.mjs"],
    languageOptions:{globals:{...globals.browser,...globals.node}},
    rules:{"no-undef":"error","no-dupe-keys":"error","no-unreachable":"error","no-constant-condition":"error","no-unused-vars":["warn",{args:"none",caughtErrors:"none"}]}}
];
