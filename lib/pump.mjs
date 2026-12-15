import { PUMP_SDK, OnlinePumpSdk, newBondingCurve, getBuyV3TokenAmountFromQuoteAmount } from "@pump-fun/pump-sdk";
import { PublicKey } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import BN from "bn.js";
import {check} from "./room.mjs";

export async function quoteBuy(rpc, d) {
  const spend = d.mode === "spawn" ? d.target - Math.floor(d.target/100) : d.spend;
  if (!spend) return {spend,minimum:0,expected:0};
  const sdk = new OnlinePumpSdk(rpc);
  const [global,feeConfig] = await Promise.all([sdk.fetchGlobal(),sdk.fetchFeeConfig()]);
  check(global.initialized && global.createV2Enabled && global.buybackFeeRecipients.some(k=>!k.equals(PublicKey.default)),
    "Pump.fun creation or buying is unavailable on devnet.");
  const curve = newBondingCurve(global);
  curve.creator = new PublicKey(d.creator);
  curve.isMayhemMode = false;
  const expected = getBuyV3TokenAmountFromQuoteAmount({global,feeConfig,mintSupply:global.tokenTotalSupply,
    bondingCurve:curve,amount:new BN(spend),curveBaseTokenBalance:curve.realTokenReserves});
  // No intervening trades are possible between creation and the first purchase.
  check(expected.gtn(0),"Increase the buy amount or leave it blank.");
  check(expected.lt(curve.realTokenReserves),"Choose a smaller target. This buy would complete the initial Pump.fun curve.");
  return {spend,expected:expected.toNumber(),minimum:expected.toNumber(),
    recipient:global.buybackFeeRecipients.find(k=>!k.equals(PublicKey.default))};
}
export async function makePumpIxs(d,uri,mint,buyer,quote) {
  const user = new PublicKey(d.creator);
  const create = await PUMP_SDK.createV2Instruction({mint,user,creator:user,name:d.name,symbol:d.symbol,uri,mayhemMode:false});
  if(!quote.spend) return {create};
  const buy = await PUMP_SDK.getBuyExactQuoteInV3InstructionRaw({user:buyer,mint,
    spendableQuoteIn:new BN(quote.spend),minTokensOut:new BN(quote.minimum),buybackFeeRecipient:quote.recipient});
  const ata = createAssociatedTokenAccountIdempotentInstruction(user,
    getAssociatedTokenAddressSync(mint,buyer,true,TOKEN_2022_PROGRAM_ID),buyer,mint,TOKEN_2022_PROGRAM_ID);
  return {create,buy,ata};
}
