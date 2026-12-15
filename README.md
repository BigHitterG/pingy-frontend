# Pingy

Pingy creates a public room, then launches a token through Pump.fun. This branch targets **Solana devnet only**. It opens in preview mode until the service and program are configured. No mainnet transactions, automatic launch, server signing, synthetic trades or local success receipts.

## Try the app locally

Use Node 22.12+ or 24 and a current Chromium browser.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:8787. Choose **spawn coin**, enter the name and ticker, add a PNG, JPG or GIF, then choose **review room**. You can save and restore a draft without a wallet. Drafts and pending transaction receipts live in IndexedDB in that browser. Profile edits and follows stay local. Signed chat posts, room details and media become public when published.

## How the launch works

1. **Review the room.** Spawn supports presets and custom targets. The creator's optional budget includes setup rent. An instant room instead records an optional creator purchase for the launch step. Check the details before the first signature. The room ID commits to the normalized form and media.
2. **Open on devnet.** A single wallet transaction initializes the room, escrow and receipt, and optionally deposits the creator's contribution. The server verifies the room against devnet before inserting its immutable record. A saved signature lets **check status** finish an interrupted publication without resending SOL. Keep the original browser data until publication succeeds.
3. **Collect contributions.** The creator reviews pending wallets. Only approved allocations count. The cap may require more wallets than the minimum. A 1% deposit fee rounds up to the nearest lamport and remains nonrefundable. A participant can withdraw their remaining deposit before launch. The creator can remove approval without receiving the participant's SOL.
4. **Review Pump.fun launch.** The creator reviews the mint, budget, minimum token output and simulated wallet debit. The app simulates again before wallet approval. Spawn requires both targets. The program verifies the adjacent Pump create_v2 instruction and uses a room PDA to buy with the pool less a 1% launch fee rounded down. The creator supplies account rent. Instant uses the creator's wallet directly and skips both Pingy fees. A failure rolls back token creation and the purchase together. Solana network fees may still apply.
5. **Verify and claim.** The app reads the confirmed mint from the program receipt and links to Solana Explorer on devnet. Approved participants claim their proportional Token-2022 share and excess SOL. The final claim receives integer rounding dust. Unapproved participants can still withdraw after launch. The app makes no claim of a mainnet Pump.fun listing or trading market.

## Connect devnet

- [ ] Apply the two SQL files in `supabase/migrations` in filename order to an isolated project. They create new tables, leaving legacy rooms untouched. Verify that only the server can write. Existing native rooms and balances need a separate migration or continued access to the old client before any cutover.
- [ ] Build and review `program/programs/pingy_spawn` with the existing devnet upgrade authority. Verify the program ID in `program/Anchor.toml`, Rust, the IDL and `lib/room.mjs`. Verify the deployed binary against the reviewed one. **Only pingy_spawn.so belongs on devnet.** The purchase fixture in the test workspace must never be deployed. The app does not need an authority secret.
- [ ] Deploy the root Vercel project at a stable, publicly reachable HTTPS origin. The app serves token metadata and images there. Keep the full metadata URL within 108 bytes for the tested packet budget. Make sure the API and assets are publicly readable without authentication or redirects.
- [ ] Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `PINGY_PUBLIC_ORIGIN` in the server environment. Optionally set `PINGY_SERVER_RPC` to a private devnet RPC. The browser uses Solana's public devnet endpoint. Keep `PINGY_ENABLE_DEVNET=false`. No wallet secret goes into the server or the repository.
- [ ] Set `PINGY_SETUP_WALLET` to the operator's **public** devnet address. Connect that wallet in Phantom on the configured site and review **prepare devnet table**. This one-time step requires test SOL for rent and fees. Save the returned address as `PINGY_DEVNET_TABLE`, clear the setup wallet and redeploy. Keep the table active.
- [ ] Run `npm run check:devnet` with the public origin set in the shell or a local .env file. It checks public configuration, database reads, genesis, executable program accounts, the live SDK quote and packet sizes without signing or submitting anything. It cannot establish which program version is deployed.
- [ ] Set `PINGY_ENABLE_DEVNET=true` on the test deployment. Run both flows with Phantom on desktop and a phone. Use test wallets and test SOL only. Check the metadata URL, ticker, mint, recipients, token balances, rent, creator fees and network fees independently. Test cancellation, slow confirmations, reloading, a failed launch, refunds and claims across devices.
- [ ] For a new release, keep pending receipts and a working withdrawal and claim route available. Turning the flag off also disables those actions in this client. It does not pause the on-chain program.

## Reproduce the local checks

```sh
npm run lint
npm test
CHROMIUM_PATH=/path/to/chromium npm run test:browser
(cd program && cargo fmt --check && cargo test --locked)
npm run idl
npm run build:sbf
npm run test:svm
CHROMIUM_PATH=/path/to/chromium npm run test:flow
```

The SBF tests use Rust, cargo-build-sbf with the v0 target, and LiteSVM. The browser tests intercept traffic and use ephemeral keys. A deliberate HTTP 503 tests recovery. The full flow drives Chromium against the compiled Pingy program and Token-2022 in memory. The purchase fixture supplies preinitialized mint and reserve accounts, transfers test funds, and returns a fixed token output. It does not execute Pump's program, pricing, metadata creation or fees. API tests use local RPC and storage substitutes. Run the SQL separately on the test database.

## Before real funds

- Validate Pump create_v2 and buy_exact_quote_in_v3 on devnet using the pinned SDK. Verify the live account layout, buyback recipient, quote, compute budget and event receipts. Resolve any differences before considering mainnet.
- Review the program, authority model, fee custody and escrow accounting independently. There is no new vault payout instruction. Confirm the two fee rates and choose a treasury policy before enabling real fees.
- Review the dependency advisories reported by `npm audit --omit=dev` through the Solana and Pump SDK dependencies. Forced major-version changes require full retesting.
- Plan durable metadata hosting, backups, independent recovery for lost browser storage, production RPC capacity, rate limits, content moderation, alerting and operational ownership. Review public launch terms and rights to uploaded media.
- Mainnet requires a separately reviewed network configuration, program deployment and verification, address table, metadata origin, storage isolation and release approval. The devnet flag cannot enable it.

The client uses the [official Pump SDK](https://www.npmjs.com/package/@pump-fun/pump-sdk) and [Pump program documentation](https://github.com/pump-fun/pump-public-docs). The on-chain program uses Rust and Anchor on Solana.
