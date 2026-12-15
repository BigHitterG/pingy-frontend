// RPC-shaped bridge for the isolated Chromium test. Real signature checks,
// Pingy SBF and Token-2022, with an explicit fixture in place of Pump.
import {LiteSVM,FailedTransactionMetadata} from "litesvm";
import {Keypair,PublicKey,SystemProgram,AddressLookupTableProgram,Transaction,VersionedTransaction} from "@solana/web3.js";
import {TOKEN_2022_PROGRAM_ID as token,MintLayout,AccountLayout} from "@solana/spl-token";
import bs58 from "bs58";
import {addresses,PINGY,PUMP,DEVNET} from "../lib/room.mjs";
import {actionIx} from "../lib/transactions.mjs";

export function localChain(wallet,table,lookup,globals){
  const vm=new LiteSVM();
  vm.addProgramFromFile(PINGY,"program/target/deploy/pingy_spawn.so");
  vm.addProgramFromFile(PUMP,"program/target/deploy/purchase_fixture.so");
  const seed=(pk,data,owner)=>vm.setAccount(pk,{data,owner,lamports:10000000,executable:false,rentEpoch:0});
  seed(table.key,lookup,AddressLookupTableProgram.programId);
  for(const [key,data] of globals)seed(new PublicKey(key),data,PUMP);
  vm.airdrop(wallet.publicKey,10000000000n);
  vm.warpToSlot(20n);
  const participants=[wallet];
  const context=value=>({context:{slot:20},value});
  const account=key=>{
    const info=vm.getAccount(new PublicKey(key));
    return info ? {lamports:Number(info.lamports),owner:info.owner.toString(),data:[Buffer.from(info.data).toString("base64"),"base64"],
      executable:info.executable,rentEpoch:0} : null;
  };
  const assertSuccess=result=>{
    if(result instanceof FailedTransactionMetadata) throw Error(result.toString()+"\n"+result.meta().logs().join("\n"));
  };
  const populate=async id=>{
    async function act(kp,ix){
      vm.expireBlockhash();
      const tx=new Transaction({feePayer:kp.publicKey,recentBlockhash:vm.latestBlockhash()}).add(await ix);
      tx.sign(kp);
      assertSuccess(vm.sendTransaction(tx));
    }
    for(let i=0;i<10;i++){
      const kp=Keypair.generate();
      participants.push(kp);
      vm.airdrop(kp.publicKey,2000000000n);
      await act(kp,actionIx("ping_deposit",id,kp.publicKey,{gross:303030304}));
      // Leave the final wallet for approval through the UI.
      if(i<9) await act(wallet,actionIx("approve_user",id,wallet.publicKey,{user:kp.publicKey}));
    }
  };
  function seedPurchase(tx){
    // The fixture skips create_v2, so supply a preinitialized mint and
    // reserve to test the surrounding transaction without a Pump deployment.
    const keys=tx.message.getAccountKeys({addressLookupTableAccounts:[table]});
    const [,create,launch,,directBuy]=tx.message.compiledInstructions;
    const mint=keys.get(create.accountKeyIndexes[0]);
    if(vm.getAccount(mint))return;
    const m=Buffer.alloc(MintLayout.span);
    MintLayout.encode({mintAuthorityOption:0,mintAuthority:PublicKey.default,supply:1000000000000000n,decimals:6,
      isInitialized:true,freezeAuthorityOption:0,freezeAuthority:PublicKey.default},m);
    seed(mint,m,token);
    const indices=directBuy?.accountKeyIndexes || launch.accountKeyIndexes.slice(12);
    if(!indices.length)return;
    const [pool,source,buyer]=[5,6,8].map(i=>keys.get(indices[i]));
    seed(pool,Buffer.alloc(0),SystemProgram.programId);
    const src=Buffer.alloc(AccountLayout.span);
    AccountLayout.encode({mint,owner:buyer,amount:1000000000000000n,delegateOption:0,delegate:PublicKey.default,
      state:1,isNativeOption:0,isNative:0n,delegatedAmount:0n,closeAuthorityOption:0,closeAuthority:PublicKey.default},src);
    seed(source,src,token);
  }
  async function request(method,params,room){
    switch(method){
      case "getGenesisHash":return DEVNET;
      case "getAccountInfo":return context(account(params[0]));
      case "getMultipleAccounts":return context(params[0].map(account));
      case "getBalance":return context(Number(vm.getBalance(new PublicKey(params[0]))||0n));
      case "getMinimumBalanceForRentExemption":return Number(vm.minimumBalanceForRentExemption(BigInt(params[0])));
      case "getLatestBlockhash":
        vm.expireBlockhash();
        return context({blockhash:vm.latestBlockhash(),lastValidBlockHeight:200});
      case "getSignatureStatuses":return context(params[0].map(sig=>vm.getTransaction(bs58.decode(sig)) ?
        {slot:20,confirmations:1,err:null,confirmationStatus:"confirmed"}:null));
      case "getProgramAccounts":{
        const pdas=await Promise.all(participants.map(k=>addresses(room.id,k.publicKey)));
        return pdas.map(a=>({pubkey:a.deposit.toString(),account:account(a.deposit)})).filter(row=>row.account);
      }
      case "simulateTransaction":{
        const tx=VersionedTransaction.deserialize(Buffer.from(params[0],"base64"));
        if(tx.signatures.length===2)seedPurchase(tx);
        vm.withSigverify(false);
        try {
          const sim=vm.simulateTransaction(tx);
          assertSuccess(sim);
          const accounts=params[1]?.accounts?.addresses.map(key=>{
            const [,a]=sim.postAccounts().find(([k])=>k.toString()===key);
            return {...account(key),lamports:Number(a.lamports())};
          });
          return context({err:null,logs:[],accounts});
        }finally{vm.withSigverify(true);}
      }
      case "sendTransaction":{
        const tx=VersionedTransaction.deserialize(Buffer.from(params[0],"base64"));
        assertSuccess(vm.sendTransaction(tx));
        return bs58.encode(tx.signatures[0]);
      }
      default:throw Error("Unexpected request "+method);
    }
  }
  return {request,populate};
}
