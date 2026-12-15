module.exports = function handler(_req,res) {
  const origin = (process.env.PINGY_PUBLIC_ORIGIN || "").replace(/\/$/,"");
  const table = process.env.PINGY_DEVNET_TABLE || "";
  const storage = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  res.setHeader("Cache-Control","no-store");
  res.status(200).json({
    origin, table, storage, setupWallet:process.env.PINGY_SETUP_WALLET || "",
    enabled: process.env.PINGY_ENABLE_DEVNET === "true" && storage && !!origin && !!table,
  });
};
