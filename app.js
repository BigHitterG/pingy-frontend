import { SOLANA_CLUSTER, connection, PublicKey, TOKEN_PROGRAM_ID } from "./lib/solana.js";
function surfaceFatalMessage(prefix, err){
  const message = String(err?.message || err || "unknown error");
  const full = `${prefix}: ${message}`;
  console.error(full, err);
  const toastEl = document.getElementById("toast");
  const toastTextEl = document.getElementById("toastText");
  if(toastEl && toastTextEl){
    toastTextEl.textContent = full;
    toastEl.classList.add("on");
    return;
  }
  alert(full);
}

window.addEventListener("error", (event) => {
  surfaceFatalMessage("[pingy] crash", event?.error || event?.message || event);
});

window.addEventListener("unhandledrejection", (event) => {
  surfaceFatalMessage("[pingy] unhandled rejection", event?.reason || event);
});

const $ = (id) => document.getElementById(id);

import {chatPayload} from "./lib/chat.mjs";
import {Keypair} from "@solana/web3.js";
import {TOKEN_2022_PROGRAM_ID} from "@solana/spl-token";
import {check,lamports,funding,normalizeDraft,roomId as idFor,uriFor,launchBlock,media,sizes,safeLink,verifyRoom,addresses} from "./lib/room.mjs";
import {preflight,setupCost,openIxs,actionIx,launchIxs} from "./lib/transactions.mjs";
import {walletPositions,claimAmount,loadSettings,setupTable,fetchState,json,submit,pending,recover,saveDraft,readDraft} from "./lib/client.mjs";
import {Buffer} from "buffer";

let config={enabled:false}, working=false;
const sol=n=>(n/1e9).toLocaleString("en-US",{maximumFractionDigits:9})+" SOL";
const getNormalizedWallet=w=>String(w||"").trim();
const tokens=n=> (BigInt(n)/1000000n).toLocaleString()+"."+String(BigInt(n)%1000000n).padStart(6,"0");
const isCreator=(r,w)=>!!w && r?.creator_wallet===w;
const isNativeLaunchBackend=()=>false;
const isPumpfunRoom=r=>!!r?.draft;
const isRoomLaunchLive=r=>!!r?.onchain?.live;

const readRoomEscrowSnapshot=r=>r?.onchain || {byWallet:{},pendingWallets:[],approvedWallets:[]};
const getWalletGrossCommittedSol=(r,w)=>readRoomEscrowSnapshot(r).byWallet[w]?.committed_sol || 0;
const getRoomTotalCommittedSol=r=>(r.onchain?.allocated || 0)/1e9;

const spawnProgress01=r=>r.draft.target ? (r.onchain?.allocated || 0)/r.draft.target : 0;
const getDisplayedRoomPhaseLabel=r=>isRoomLaunchLive(r)?"Pump.fun · devnet":r.draft.mode==="instant"?"Awaiting launch":"Spawn in progress";
const primaryActionForRoom=()=>({label:"open room",opensTrade:false});
const getDisplayedRoomSubline=r=>r.desc || "—";
const reportFatal=err=>surfaceFatalMessage("Pingy could not start",err);

function fromRow(row) {
  const d=row.details, uri=uriFor(config.origin,row.id);
  check(uri===row.uri,"Room origin mismatch.");
  const img="/api/rooms?id="+row.id+"&part=";
  return {id:row.id,draft:d,uri,name:d.name,ticker:d.symbol,desc:d.description,creator_wallet:d.creator,
    created_at:new Date(row.created_at).toLocaleDateString(),image:img+"image",banner:row.has_banner?img+"banner":"",
    socials:{x:safeLink(d.twitter,"x"),tg:safeLink(d.telegram,"telegram"),web:safeLink(d.website,"website")},
    launch_mode:d.mode,launch_preset:d.preset,min_approved_wallets:d.wallets,spawn_target_sol:d.target/1e9,
    max_wallet_share_bps:d.bps,positions:{},approval:{},approverWallets:{[d.creator]:true},blockedWallets:{},
    state:"SPAWNING",_lastActivity:Date.parse(row.created_at)};
}
function setRoomState(r,s){
  r.onchain=s;
  state.onchain[r.id]=s;
  r.state=s.live?"BONDED":"SPAWNING";
  r.token_address=s.mint;
}
let beforeDate="";
    const LAMPORTS_PER_SOL = 1_000_000_000;
    const PING_FEE_BPS = 100;
    const BPS_DENOM = 10_000;
    function statusToString(status){
      if(typeof status === "string") return status;
      if(typeof status === "number") return String(status);
      if(status && typeof status === "object"){
        if(typeof status.value === "string") return status.value;
        if(typeof status.kind === "string") return status.kind;
        const keys = Object.keys(status);
        if(keys.length === 1) return keys[0];
      }
      return String(status || "");
    }

    function normalizeDepositStatus(status){
      const raw = statusToString(status).toLowerCase();
      if(raw === "denied") return "rejected";
      return raw;
    }


    function computeGrossPositionInputForCommittedLamports(targetCommittedLamports){
      const safeTargetLamports = Math.max(0, Math.floor(Number(targetCommittedLamports || 0)));
      if(safeTargetLamports <= 0) return 0;
      return Math.ceil((safeTargetLamports * BPS_DENOM) / (BPS_DENOM - PING_FEE_BPS));
    }


    const THEME_STORAGE_KEY = "pingy_theme";


    let homeView;
    let roomView;
    let chatView;
    let profileView;
    let legalView;
    let homeBtn;
    let roomContextToggleBtn;

    let walletPill;
    let walletMenu;
    let walletDropdown;
    let walletProfileItem;
    let walletViewWalletItem;
    let walletCopyItem;
    let walletDisconnectItem;
    let connectBtn;
    let themeToggleBtn;
    let currentTheme = "dark";

    let activeProfileTab = "balances";

    let toast;
    let toastText;
    let toastTimer = null;


    function showToast(msg){
      if(!toast || !toastText) return alert(msg || "connect wallet first.");
      toastText.textContent = msg || "connect wallet first.";
      toast.classList.add("on");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("on"), 2400);
    }

    function applyTheme(theme){
      const normalizedTheme = theme === "dark" ? "dark" : "light";
      currentTheme = normalizedTheme;
      document.body.classList.toggle("dark-mode", normalizedTheme === "dark");
      if(themeToggleBtn){
        const isDark = normalizedTheme === "dark";
        themeToggleBtn.textContent = isDark ? "light" : "dark";
        themeToggleBtn.setAttribute("aria-pressed", isDark ? "true" : "false");
        themeToggleBtn.setAttribute("aria-label", isDark ? "switch to light mode" : "switch to dark mode");
      }
    }

    function loadThemeFromStorage(){
      let savedTheme = null;
      try {
        savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      } catch (err){
        savedTheme = null;
      }
      applyTheme(savedTheme === "light" ? "light" : "dark");
    }

    function toggleTheme(){
      const nextTheme = currentTheme === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch (err){
        // ignore localStorage write failures
      }
    }

    function explorerTxUrl(signature){
      return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
    }

    function explorerAddressUrl(address){
      return `https://explorer.solana.com/address/${address}?cluster=devnet`;
    }

    function lifecyclePhaseLabel(state){
      if(state === "SPAWNING") return "SPAWNING";
      if(state === "BONDING") return "BONDING";
      if(state === "BONDED") return "Pump.fun · devnet";
      return state || "—";
    }

    function setView(which){
      const isHome = (which === "home");
      const isRoom = (which === "room");
      const isChat = (which === "chat");
      const isProfile = (which === "profile");
      const isLegal = (which === "legal");
      homeView.classList.toggle("on", isHome);
      roomView.classList.toggle("on", isRoom);
      chatView.classList.toggle("on", isChat);
      profileView.classList.toggle("on", isProfile);
      legalView.classList.toggle("on", isLegal);
      homeBtn.style.display = isHome ? "none" : "inline-block";
      if(roomContextToggleBtn){
        const showRoomContextToggle = (isRoom || isChat) && !!activeRoomId;
        roomContextToggleBtn.style.display = showRoomContextToggle ? "inline-block" : "none";
        roomContextToggleBtn.textContent = isChat ? "room" : "chat";
      }
      const roomActionDock = $("roomActionDock");
      if(roomActionDock) roomActionDock.style.display = isRoom ? "block" : "none";
    }

    function escapeText(s){
      return String(s)
        .replaceAll("&","&amp;")
        .replaceAll("<","&lt;")
        .replaceAll(">","&gt;")
        .replaceAll('"',"&quot;")
        .replaceAll("'","&#039;");
    }


    function shortWallet(w){
      if(!w) return "not connected";
      return w.slice(0,4) + "..." + w.slice(-4);
    }
    async function copyToClipboard(text){
      try { await navigator.clipboard.writeText(text); }
      catch(e){
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
    }



    const PRESETS = {
      fast: { key: "fast", label: "Fast", minWallets: 10, targetSol: 3, maxWalletShareBps: 1000 },
      balanced: { key: "balanced", label: "Balanced", minWallets: 20, targetSol: 5, maxWalletShareBps: 700 },
      high_quality: { key: "high_quality", label: "High Quality", minWallets: 30, targetSol: 8, maxWalletShareBps: 500 },
    };
    const CREATE_LIMITS = {
      minApprovedWalletsMin: 10,
      minApprovedWalletsMax: 50,
      spawnTargetSolMin: 1,
      spawnTargetSolMax: 100,
      maxWalletSharePctMin: 2,
      maxWalletSharePctMax: 20,
    };

    function getCreateLaunchMode(){
      return String($("newLaunchMode")?.value || "spawn").toLowerCase() === "instant" ? "instant" : "spawn";
    }


    function selectedPresetKey(){
      return String($("newPreset")?.value || "fast").toLowerCase();
    }


    function asNumberInputValue(id){
      const raw = ($(id)?.value || "").trim();
      if(!raw) return NaN;
      return Number(raw);
    }

    function getCreateLaunchConfig(){
      const launchMode = getCreateLaunchMode();
      if(launchMode === "instant"){
        return {
          launchMode: "instant",
          launchPreset: null,
          minApprovedWallets: 0,
          spawnTargetSol: 0,
          spawnTargetLamports: 0,
          maxWalletShareBps: 0,
          maxWalletSharePct: 0,
          capPerWalletSol: 0,
        };
      }

      const mode = selectedPresetKey();
      if(mode !== "custom"){
        const preset = PRESETS[mode] || PRESETS.fast;
        const spawnTargetSol = Number(preset.targetSol || 0);
        const maxWalletShareBps = Number(preset.maxWalletShareBps || 0);
        const maxWalletSharePct = maxWalletShareBps / 100;
        return {
          launchMode: "spawn",
          launchPreset: preset.key,
          minApprovedWallets: Number(preset.minWallets || 0),
          spawnTargetSol,
          spawnTargetLamports: Math.round(spawnTargetSol * LAMPORTS_PER_SOL),
          maxWalletShareBps,
          maxWalletSharePct,
          capPerWalletSol: spawnTargetSol * (maxWalletShareBps / 10000),
        };
      }

      const minApprovedWallets = asNumberInputValue("customMinWallets");
      const spawnTargetSol = asNumberInputValue("customSpawnTargetSol");
      const maxWalletSharePct = asNumberInputValue("customMaxWalletSharePct");
      const maxWalletShareBps = Math.round(maxWalletSharePct * 100);
      return {
        launchMode: "spawn",
        launchPreset: "custom",
        minApprovedWallets,
        spawnTargetSol,
        spawnTargetLamports: Math.round(spawnTargetSol * LAMPORTS_PER_SOL),
        maxWalletShareBps,
        maxWalletSharePct,
        capPerWalletSol: spawnTargetSol * (maxWalletShareBps / 10000),
      };
    }

    function validateCreateLaunchConfig(config){
      const c = config || {};
      if(c.launchMode === "instant") return { ok:true, config: c };
      if(!Number.isFinite(c.minApprovedWallets) || !Number.isInteger(c.minApprovedWallets)){
        return { ok:false, message: "Minimum approved wallets must be between 10 and 50." };
      }
      if(c.minApprovedWallets < CREATE_LIMITS.minApprovedWalletsMin || c.minApprovedWallets > CREATE_LIMITS.minApprovedWalletsMax){
        return { ok:false, message: "Minimum approved wallets must be between 10 and 50." };
      }
      if(!Number.isFinite(c.spawnTargetSol)){
        return { ok:false, message: `Spawn target must be between ${CREATE_LIMITS.spawnTargetSolMin} and ${CREATE_LIMITS.spawnTargetSolMax} SOL.` };
      }
      if(c.spawnTargetSol < CREATE_LIMITS.spawnTargetSolMin || c.spawnTargetSol > CREATE_LIMITS.spawnTargetSolMax){
        return { ok:false, message: `Spawn target must be between ${CREATE_LIMITS.spawnTargetSolMin} and ${CREATE_LIMITS.spawnTargetSolMax} SOL.` };
      }
      if(!Number.isFinite(c.maxWalletSharePct)){
        return { ok:false, message: "Max wallet share must be between 2% and 20%." };
      }
      if(c.maxWalletSharePct < CREATE_LIMITS.maxWalletSharePctMin || c.maxWalletSharePct > CREATE_LIMITS.maxWalletSharePctMax){
        return { ok:false, message: "Max wallet share must be between 2% and 20%." };
      }
      if(!Number.isFinite(c.maxWalletShareBps) || c.maxWalletShareBps < 200 || c.maxWalletShareBps > 2000){
        return { ok:false, message: "Max wallet share must be between 2% and 20%." };
      }
      if(!Number.isInteger(c.spawnTargetLamports) || c.spawnTargetLamports <= 0){
        return { ok:false, message: "Spawn target amount is invalid." };
      }
      return { ok:true, config: c };
    }

    function roomLaunchMode(room){
      return String(room?.launch_mode || "spawn").toLowerCase() === "instant" ? "instant" : "spawn";
    }

    function roomLaunchLabel(room){
      if(roomLaunchMode(room) === "instant") return "Instant";
      const key = String(room?.launch_preset || "").toLowerCase();
      if(key === "custom") return "Spawn • Custom";
      return `Spawn • ${(PRESETS[key] || PRESETS.fast).label}`;
    }
    function roomPreset(room){
      const r = room || {};
      const key = String(r.launch_preset || "fast").toLowerCase();
      const base = PRESETS[key] || PRESETS.fast;
      return {
        ...base,
        key: key === "custom" ? "custom" : base.key,
        label: key === "custom" ? "Custom" : base.label,
        minWallets: Number(r.min_approved_wallets || base.minWallets),
        targetSol: Number(r.spawn_target_sol || base.targetSol),
        maxWalletShareBps: Number(r.max_wallet_share_bps || base.maxWalletShareBps),
      };
    }

    function spawnTargetSol(room){
      const lamports = room?.onchain?.spawn_target_lamports;
      if (typeof lamports === "number") return lamports / 1e9;
      return Number(roomPreset(room).targetSol || 0);
    }

    function minApprovedWalletsRequired(room){
      const roomMin = room?.min_approved_wallets;
      if(typeof roomMin === "number") return roomMin;
      const onchainMin = room?.onchain?.min_approved_wallets;
      if(typeof onchainMin === "number") return onchainMin;
      return Number(roomPreset(room).minWallets || 0);
    }



    function configWalletCapLamports(config){
      const targetLamports = Number(config?.spawnTargetLamports || 0);
      const shareBps = Number(config?.maxWalletShareBps || 0);
      if(targetLamports <= 0 || shareBps <= 0) return 0;
      return Math.floor((targetLamports * shareBps) / BPS_DENOM);
    }

    function updatePresetCapHint(){
      const hint = $("presetCapHint");
      const panel = $("customLaunchPanel");
      const summary = $("customLaunchSummary");
      const error = $("customLaunchError");
      if(!hint) return;
      const config = getCreateLaunchConfig();
      const capSol = Number(config.capPerWalletSol || 0);
      const pct = Number(config.maxWalletSharePct || 0);
      const wallets = Number(config.minApprovedWallets || 0);
      const target = Number(config.spawnTargetSol || 0);
      const cap=configWalletCapLamports(config);
      const required=cap ? Math.max(wallets,Math.ceil(config.spawnTargetLamports/cap)) : wallets;
      const launchLine = `Launch requires at least ${wallets} approved wallets and ${target} SOL.`+
        (required>wallets ? " At this cap, at least "+required+" wallets are needed to fill the target." : "");
      if(config.launchPreset === "custom"){
        if(panel) panel.style.display = "block";
        if(summary){
          const capHint = capSol >= 1
            ? "Higher cap = fewer large wallets can fill the raise."
            : "Lower cap = broader initial distribution.";
          summary.innerHTML = `Cap per wallet: ${sol(cap)} (${pct}%)<br>${launchLine}<br><span class="muted">${capHint}</span>`;
        }
      } else {
        if(panel) panel.style.display = "none";
      }
      if(error) error.style.display = "none";
      hint.textContent = `Cap per wallet: ${sol(cap)} (${pct}%) • ${launchLine}`;
    }

    function updateCreateLaunchModeUI(){
      const launchMode = getCreateLaunchMode();
      const spawnWrap = $("spawnLaunchSettings");
      const instantHint = $("instantLaunchHint");
      if(spawnWrap) spawnWrap.style.display = launchMode === "spawn" ? "block" : "none";
      if(instantHint) instantHint.style.display = launchMode === "instant" ? "block" : "none";
      const customError = $("customLaunchError");
      if(launchMode === "instant" && customError){
        customError.textContent = "";
        customError.style.display = "none";
      }
      if(launchMode === "spawn") updatePresetCapHint();
    }

    function prefillCustomLaunchInputsFromPreset(presetKey){
      const preset = PRESETS[String(presetKey || "").toLowerCase()] || PRESETS.fast;
      if($("customMinWallets")) $("customMinWallets").value = String(preset.minWallets);
      if($("customSpawnTargetSol")) $("customSpawnTargetSol").value = String(preset.targetSol);
      if($("customMaxWalletSharePct")) $("customMaxWalletSharePct").value = String(preset.maxWalletShareBps / 100);
    }




    // State
    let connectedWallet = null;
    let activeRoomId = null;
    const boundWalletProviders = new WeakSet();

    const profile = {
      namesByWallet: {},
      wallet_first_seen_ms: null,
      detailsByWallet: {},
      followsByWallet: {}
    };

    const PROFILE_STORAGE_KEY = "pingy_profile_v1";

    function saveProfileLocal(){
      try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile)); }
      catch(e){}
    }
    function loadProfileLocal(){
      try{
        const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
        if(!raw) return;
        const parsed = JSON.parse(raw);
        if(!parsed || typeof parsed !== "object") return;
        Object.assign(profile, parsed);
      } catch(e){}
      profile.namesByWallet = profile.namesByWallet || {};
      profile.detailsByWallet = profile.detailsByWallet || {};
      profile.followsByWallet = profile.followsByWallet || {};
    }

    function displayName(pubkey){
      const n = (profile.namesByWallet[pubkey] || "").trim();
      return n ? n : shortWallet(pubkey);
    }

    const state = {
      rooms: [],chat: {},
      onchain: {},
      onchainMeta: {},
      walletBalances: {},
      walletBalancesMeta: {},
      userEscrow: null,
      walletPubkey: null,
      maxPingLamports: 0,
      maxPingCommittedLamports: 0,
      depositRentLamportsEstimate: null,
      movers: { enabled: true, tickMs: 3000, active: new Set(), scores: {}, leadId: null, topId: null, shimmyId: null, shimmyUntil: 0 },
      activeHomeTab: "explore",
      activePingThreadId: null,
      pingReadByWallet: {},
      grossCommitDebugMeta: {},
      launchTrustExpandedByRoom: {}
    };

    const WALLET_BAL_REFRESH_MS = 6000;
    function getProvider(){
      if(typeof window === "undefined") return null;
      const p1 = window.phantom?.solana;
      if(p1?.isPhantom) return p1;

      const p2 = window.solana;
      if(p2?.isPhantom) return p2;

      const list = p2?.providers;
      if(Array.isArray(list)){
        const phantom = list.find((p) => p?.isPhantom);
        if(phantom) return phantom;
      }

      return null;
    }

    function normalizeMintAddress(mint){
      const raw = String(mint || "").trim();
      if(!raw || raw.includes("...")) return "";
      try { return new PublicKey(raw).toBase58(); }
      catch(_e){ return ""; }
    }

    async function fetchWalletBalancesSnapshot(wallet){
      if(!wallet) return null;
      const ownerPk = new PublicKey(wallet);

      const lamports = await connection.getBalance(ownerPk, "confirmed");
      const nativeSol = Number(lamports || 0) / LAMPORTS_PER_SOL;

      let depositsByThread = {};
      let tokenBalances = [];
      let depositsError = "";
      let tokensError = "";

      try {
        depositsByThread = await walletPositions(connection,state.rooms,wallet);
      } catch(e){
        depositsByThread = {};
        depositsError = String(e?.message || e || "failed to fetch deposits");
      }

      try {
        const responses=await Promise.all([TOKEN_PROGRAM_ID,TOKEN_2022_PROGRAM_ID].map(programId=>connection.getParsedTokenAccountsByOwner(ownerPk,{programId},"confirmed")));
        const tokenResp={value:responses.flatMap(v=>v.value)};
        const roomByTokenAddress = new Map();
        state.rooms.forEach((room) => {
          const normalized = normalizeMintAddress(room.token_address);
          if(normalized) roomByTokenAddress.set(normalized, room.id);
        });
        tokenBalances = [];
        for(const entry of tokenResp?.value || []){
          const info = entry?.account?.data?.parsed?.info;
          const mint = info?.mint;
          const uiAmount = Number(info?.tokenAmount?.uiAmount || 0);
          if(!mint || uiAmount <= 0) continue;
          const normalizedMint = normalizeMintAddress(mint);
          tokenBalances.push({
            mint: normalizedMint || String(mint),
            amount: uiAmount,
            roomId: roomByTokenAddress.get(normalizedMint) || null,
          });
        }
      } catch(e){
        tokenBalances = [];
        tokensError = String(e?.message || e || "failed to fetch token balances");
      }

      const snapshot = {
        wallet,
        nativeSol,
        depositsByThread,
        tokenBalances,
        fetchedAtMs: Date.now(),
      };
      if(depositsError) snapshot.deposits_error = depositsError;
      if(tokensError) snapshot.tokens_error = tokensError;
      state.walletBalances[wallet] = snapshot;
      state.walletBalancesMeta[wallet] = { fetchedAtMs: snapshot.fetchedAtMs };
      return snapshot;
    }

    function refreshWalletBalances(wallet, opts = {}){
      if(!wallet) return Promise.resolve(null);
      const force = !!opts.force;
      const now = Date.now();
      const meta = state.walletBalancesMeta[wallet] || {};
      if(!force && meta.inflight) return meta.inflight;
      if(!force && meta.fetchedAtMs && (now - meta.fetchedAtMs) < WALLET_BAL_REFRESH_MS){
        return Promise.resolve(state.walletBalances[wallet] || null);
      }
      const inflight = fetchWalletBalancesSnapshot(wallet).catch((e) => {
        const fallback = {
          wallet,
          nativeSol: 0,
          depositsByThread: {},
          tokenBalances: [],
          fetchedAtMs: Date.now(),
          error: String(e?.message || e || "balance fetch failed"),
        };
        state.walletBalances[wallet] = fallback;
        state.walletBalancesMeta[wallet] = { fetchedAtMs: fallback.fetchedAtMs };
        return fallback;
      }).finally(() => {
        const latest = state.walletBalancesMeta[wallet] || {};
        delete latest.inflight;
        state.walletBalancesMeta[wallet] = latest;
      });
      state.walletBalancesMeta[wallet] = { ...meta, inflight };
      return inflight;
    }

    function getWalletSpawnAllocations(wallet, snapshot){
      if(!wallet) return [];
      return Object.values(snapshot?.depositsByThread || {}).filter(row=>row.claimable>0n).map(row=>{
        const room=roomById(row.threadId);
        return {roomId:row.threadId,roomName:room.name,roomTicker:room.ticker,claimable:row.claimable};
      });
    }

    function roomById(id){ return state.rooms.find(r => r.id === id); }

    function getProfileDetails(wallet){
      profile.detailsByWallet = profile.detailsByWallet || {};
      const d = profile.detailsByWallet[wallet] || {};
      return {
        image: d.image || "",
        bio: d.bio || "",
        social: d.social || ""
      };
    }
    function setProfileDetails(wallet, next){
      if(!wallet) return;
      profile.detailsByWallet[wallet] = {
        image: String(next.image || ""),
        bio: String(next.bio || "").trim(),
        social: String(next.social || "").trim()
      };
      saveProfileLocal();
    }
    function getFollowingMap(wallet){
      profile.followsByWallet = profile.followsByWallet || {};
      profile.followsByWallet[wallet] = profile.followsByWallet[wallet] || {};
      return profile.followsByWallet[wallet];
    }
    function isFollowing(followerWallet, targetWallet){
      if(!followerWallet || !targetWallet) return false;
      return !!getFollowingMap(followerWallet)[targetWallet];
    }
    function followCount(wallet){
      return Object.keys(getFollowingMap(wallet)).length;
    }
    function followerCount(wallet){
      let n = 0;
      const all = profile.followsByWallet || {};
      Object.keys(all).forEach((f) => { if(all[f] && all[f][wallet]) n += 1; });
      return n;
    }
    function createdCoinsCount(wallet){
      return state.rooms.filter(r => r.creator_wallet === wallet).length;
    }




    function mountCreateCoinInSpawnTab(){
      const createCoinWrap = $("createCoinWrap");
      const createCoinHead = $("createCoinHead");
      const createCoinBody = $("createCoinBody");
      const spawnCoinTabPanel = $("spawnCoinTabPanel");
      if(!createCoinWrap || !spawnCoinTabPanel) return;

      if(createCoinWrap.parentElement !== spawnCoinTabPanel){
        spawnCoinTabPanel.appendChild(createCoinWrap);
      }

      if(createCoinHead) createCoinHead.style.display = "none";
      if(createCoinBody){
        createCoinBody.style.display = "block";
        createCoinBody.style.marginTop = "0";
      }
      createCoinWrap.classList.add("on");
      createCoinWrap.style.marginBottom = "0";
    }

    // Create coin image/banner previews
    let newImgData = null;
    let newBannerData = null;

    function toggleInfoPanel(btnId, panelId){
      const btn = $(btnId);
      const panel = $(panelId);
      if(!btn || !panel) return;
      btn.addEventListener("click", () => {
        const show = panel.style.display === "none";
        panel.style.display = show ? "block" : "none";
        btn.setAttribute("aria-expanded", show ? "true" : "false");
      });
    }

    function isLaunchTrustExpanded(roomId){
      return !!state.launchTrustExpandedByRoom?.[roomId];
    }

    function setLaunchTrustExpanded(roomId, expanded){
      if(!roomId) return;
      state.launchTrustExpandedByRoom = state.launchTrustExpandedByRoom || {};
      state.launchTrustExpandedByRoom[roomId] = !!expanded;
    }

    function syncLaunchTrustPanel(roomId){
      const toggle = $("launchTrustToggle");
      const body = $("launchTrustBody");
      if(!toggle || !body) return;
      const expanded = isLaunchTrustExpanded(roomId);
      toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
      body.style.display = expanded ? "block" : "none";
      if(toggle.dataset.boundRoomId !== roomId){
        toggle.onclick = () => {
          const nextExpanded = !isLaunchTrustExpanded(roomId);
          setLaunchTrustExpanded(roomId, nextExpanded);
          syncLaunchTrustPanel(roomId);
        };
        toggle.dataset.boundRoomId = roomId;
      }
    }

    function setImagePreview(elId, dataUrl, emptyText){
      const prev = $(elId);
      prev.innerHTML = "";
      if(!dataUrl){
        prev.innerHTML = `<span class="muted">${emptyText}</span>`;
        return;
      }
      const im = document.createElement("img");
      im.src = dataUrl;
      im.alt = "";
      prev.appendChild(im);
    }

    function setCoinImageValidationMessage(message){
      const errorEl = $("newImgError");
      if(!errorEl) return;
      errorEl.textContent = message || "";
      errorEl.style.display = message ? "block" : "none";
    }

    function hasRequiredCoinImage(){
      return !!String(newImgData || "").trim();
    }

    function updateCreateCoinSubmitState({ showValidation = false } = {}){
      const createBtn = $("createCoinBtn");
      const hasImage = hasRequiredCoinImage();
      if(createBtn) createBtn.disabled = false;
      if(!hasImage && showValidation){
        setCoinImageValidationMessage("coin image is required to spawn.");
      } else if(showValidation || hasImage){
        setCoinImageValidationMessage("");
      }
      return hasImage;
    }

    function handleImageInput({inputId,maxBytes,assignData,previewId,emptyText,overLimitMsg,onAfterChange}){
      let seq=0;
      $(inputId).addEventListener("change", async e=>{
        const version=++seq, file=e.target.files?.[0];
        assignData(null);
        setImagePreview(previewId,null,emptyText);
        onAfterChange?.();
        if(!file)return;
        try {
          check(file.size<=maxBytes,overLimitMsg);
          const data=media("data:"+file.type+";base64,"+Buffer.from(await file.arrayBuffer()).toString("base64"),true);
          const img=new Image();img.src=data;
          await img.decode();
          check(img.naturalWidth*img.naturalHeight<=25000000,"Use an image under 25 megapixels.");
          if(version!==seq)return;
          assignData(data);
          setImagePreview(previewId,data,emptyText);
          $("formError").textContent="";
        }catch(err){if(version===seq){e.target.value="";$("formError").textContent=err.message;}}
        onAfterChange?.();
      });
    }
    toggleInfoPanel("coinImageInfoBtn", "coinImageInfo");
    toggleInfoPanel("socialsInfoBtn", "socialsInfo");

    handleImageInput({
      inputId: "newImg",
      maxBytes: 1500000,
      assignData: (v) => { newImgData = v; },
      previewId: "newImgPreview",
      emptyText: "no coin image",
      overLimitMsg: "coin image too large (max 1.5mb).",
      onAfterChange: () => updateCreateCoinSubmitState()
    });

    handleImageInput({
      inputId: "newBanner",
      maxBytes: 1000000,
      assignData: (v) => { newBannerData = v; },
      previewId: "newBannerPreview",
      emptyText: "no banner",
      overLimitMsg: "banner too large (max 1mb)."
    });


    function setWalletDropdown(on){
      const open = !!on && !!connectedWallet;
      walletDropdown.classList.toggle("on", open);
      walletDropdown.setAttribute("aria-hidden", open ? "false" : "true");
    }

    function updateHeaderWalletUI(){
      const connected = !!connectedWallet;
      walletMenu.style.display = connected ? "block" : "none";
      connectBtn.style.display = connected ? "none" : "inline-block";
      if(connected){
        walletPill.textContent = displayName(connectedWallet);
      } else {
        walletPill.textContent = "wallet";
      }
    }

    function closeWalletDropdown(){
      setWalletDropdown(false);
    }

    function navigateHash(path){
      const target = "#/" + path;
      if(location.hash !== target) location.hash = target;
    }

    function openProfile(wallet){
      if(!wallet) return;
      navigateHash("profile/" + encodeURIComponent(wallet));
    }


    async function init(){
async function loadRooms(id="",older=false){
  const suffix=id ? "?id="+encodeURIComponent(id) : older ? "?before="+encodeURIComponent(beforeDate) : "";
  const {rooms}=await json("/api/rooms"+suffix);
  if(!id){
    beforeDate=rooms.at(-1)?.created_at;
    $("moreRooms").hidden=rooms.length<60;
  }
  const added=[];
  for(const row of rooms){
    if(!roomById(row.id)){
      const r=fromRow(row);
      added.push(r);
      state.rooms.push(r);
    }
  }
  $("noRooms").hidden=!!state.rooms.length;
  renderHome();
  // Batched receipt lookups keep discovery independent of deposit scans.
  for(let i=0;i<added.length;i+=40){
    const group=added.slice(i,i+40);
    const pairs=await Promise.all(group.map(r=>addresses(r.id)));
    const infos=await connection.getMultipleAccountsInfo(pairs.flatMap(a=>[a.thread,a.receipt]),"confirmed");
    await Promise.allSettled(group.map(async(r,j)=>{
      const result=await verifyRoom(r.id,r.draft,r.uri,infos.slice(2*j,2*j+2));
      if(!r.onchain) setRoomState(r,{...result,approved_count:result.count,byWallet:{},approvedWallets:[],pendingWallets:[]});
    }));
  }
  renderHome();
}
async function refreshRoomOnchainSnapshot(id,{force=false}={}){
  const r=roomById(id);
  if(!r) return;
  if(!force && r.loading) return r.loading;
  const seq=(r.seq||0)+1;
  r.seq=seq;
  r.loading=fetchState(connection,r).then(s=>{
    if(seq===r.seq){setRoomState(r,s); r.loadError="";}
    return s;
  }).catch(e=>{
    if(seq===r.seq) r.loadError=e.message;
    return null;
  }).finally(()=>{if(seq===r.seq)r.loading=null;});
  return r.loading;
}
async function refreshRoomFromChain(){
  if(!activeRoomId)return;
  await refreshRoomOnchainSnapshot(activeRoomId,{force:true});
}
function status(text){
  $("txStatus").textContent=text;
  if($("reviewDialog").open) $("reviewStatus").textContent=text;
}
function txLink(signature){
  $("txLink").hidden=!signature;
  if(signature) $("txLink").href=explorerTxUrl(signature);
}
async function finished(record){
  if(!record)return;
  txLink(record.signature);
  if(record.table){
    status("Devnet table created. Set PINGY_DEVNET_TABLE to "+record.table);
    return;
  }
  status("Confirmed on Solana devnet.");
  if(record.draft){
    $("restoreDraft").hidden=true;
    clearCreateForm();
    await loadRooms(record.id);
    openRoom(record.id);
  }
  const r=roomById(record.id);
  if(r) {
    await refreshRoomOnchainSnapshot(r.id,{force:true});
    if(activeRoomId===r.id) renderRoom(r.id);
    renderHome();
  }
  if(connectedWallet){
    delete state.walletBalances[connectedWallet];
    delete state.walletBalancesMeta[connectedWallet];
  }
}
async function run(task) {
  if(working)return;
  working=true;
  $("reviewClose").disabled=true;
  $("reviewConfirm").disabled=true;
  try { await task(); }
  catch(err) {
    const msg=err?.code===4001||/user rejected|^rejected$|cancelled/i.test(err.message)?"Wallet request cancelled. Your draft is unchanged.":err.message;
    status(msg);
    if(!$("reviewDialog").open) showToast(msg);
  } finally {
    working=false;
    $("reviewClose").disabled=false;
    $("reviewConfirm").disabled=false;
    const record=await pending().catch(()=>null);
    $("recoverTx").hidden=!record;
    if(record){
      status("Confirmation or room publication is pending. Check status before signing again.");
      txLink(record.signature);
      $("reviewDialog").close();
    }
    if(activeRoomId) renderRoom(activeRoomId);
  }
}
async function transact(wallet,ixs,context,mint,maxCost){
  check(config.enabled || (context.table && config.setupWallet===wallet),"Devnet is not connected.");
  check(connectedWallet===wallet,"Wallet changed. Review again.");
  check(!await pending(),"Check the previous transaction before signing.");
  txLink(null);
  const record=await submit({rpc:connection,provider:getProvider(),wallet,ixs,mint,
    table:mint?config.table:null,progress:status,maxCost},context);
  $("reviewDialog").close();
  closeModal($("pingBack"));
  await finished(record);
}
function review({title,name,image,lines,action,confirm,draft}){
  const dialog=$("reviewDialog");
  $("reviewTitle").textContent=title;
  $("reviewName").textContent=name;
  $("reviewImage").hidden=!image;
  if(image)$("reviewImage").src=image;
  $("reviewDetails").replaceChildren(...lines.filter(Boolean).map(text=>{
    const row=document.createElement("div");
    row.textContent=text;
    return row;
  }));
  $("reviewStatus").textContent=draft && !config.enabled?config.message:"Solana devnet only. Review the amounts in your wallet.";
  $("saveDraft").hidden=!draft;
  $("saveDraft").onclick=()=>run(async()=>{
    await saveDraft(draft);
    $("restoreDraft").hidden=false;
    $("reviewStatus").textContent="Draft saved on this device.";
  });
  $("reviewConfirm").hidden=!confirm;
  $("reviewConfirm").textContent=action || "confirm";
  $("reviewConfirm").onclick=()=>run(confirm);
  dialog.showModal();
  dialog.scrollTop=0;
}

      homeView = $("homeView");
      roomView = $("roomView");
      chatView = $("chatView");
      profileView = $("profileView");
      legalView = $("legalView");
      homeBtn = $("homeBtn");
      roomContextToggleBtn = $("roomContextToggleBtn");

      walletPill = $("walletPill");
      walletMenu = $("walletMenu");
      walletDropdown = $("walletDropdown");
      walletProfileItem = $("walletProfileItem");
      walletViewWalletItem = $("walletViewWalletItem");
      walletCopyItem = $("walletCopyItem");
      walletDisconnectItem = $("walletDisconnectItem");
      connectBtn = $("connectBtn");
      themeToggleBtn = $("themeToggleBtn");
      loadThemeFromStorage();
      updateCreateCoinSubmitState();
      toast = $("toast");
      toastText = $("toastText");
      loadProfileLocal();
    async function providerConnect(provider, opts){
      if(!provider || typeof provider.connect !== "function"){
        throw new Error("Wallet provider connect not available");
      }
      return opts ? provider.connect(opts) : provider.connect();
    }

    function getExplorerAccountUrl(wallet){
      const base = `https://explorer.solana.com/address/${encodeURIComponent(wallet)}`;
      return SOLANA_CLUSTER === "devnet" ? `${base}?cluster=devnet` : base;
    }

    function refreshWalletViews(){
      updateHeaderWalletUI();
      renderHome();
      if(activeRoomId) renderRoom(activeRoomId);
      if(state.activeHomeTab==="pings" && connectedWallet && config.storage)openPingsInbox();
      if(profileView.classList.contains("on")) renderProfilePage();
    }

    function setConnectedWallet(nextWallet){
      connectedWallet = nextWallet || null;
      state.walletPubkey = connectedWallet;
      $("setupTable").hidden=!(connectedWallet && config.setupWallet===connectedWallet && !config.table);
      if(connectedWallet) console.log("[pingy] wallet connected", { connectedWallet });
    }

    function clearWalletScopedCaches(){
      state.userEscrow = null;

      state.onchainMeta = {};
    }

    function clearWalletDerivedState(prevWallet = null){
      state.userEscrow = null;
      state.grossCommitDebugMeta = {};
      if(prevWallet){
        delete state.walletBalances[prevWallet];
        delete state.walletBalancesMeta[prevWallet];
      }
    }

    function clearConnectedWallet(opts = {}){
      const prevWallet = connectedWallet;
      if(prevWallet) console.log("[wallet-sync] wallet disconnected", { wallet: prevWallet, reason: opts.reason || "unknown" });
      setConnectedWallet(null);
      clearWalletDerivedState(prevWallet);
      clearWalletScopedCaches();
      refreshWalletViews();
      console.log("[wallet-sync] cleared previous wallet state", { from: prevWallet, to: null });
    }

    async function handleWalletChanged(nextWallet, opts = {}){
      const prevWallet = connectedWallet;
      const normalizedNextWallet = nextWallet || null;
      console.log("[wallet-sync] switching wallet", { from: prevWallet, to: normalizedNextWallet, source: opts.source || "unknown" });
      if(!normalizedNextWallet){
        clearConnectedWallet({ reason: opts.source || "wallet-changed-empty" });
        return;
      }

      setConnectedWallet(normalizedNextWallet);
      clearWalletDerivedState(prevWallet && prevWallet !== normalizedNextWallet ? prevWallet : null);
      clearWalletScopedCaches();
      console.log("[wallet-sync] cleared previous wallet state", { from: prevWallet, to: normalizedNextWallet });

      await refreshRoomFromChain();
      console.log("[wallet-sync] refreshed balances for new wallet", { wallet: normalizedNextWallet });
      refreshWalletViews();
      console.log("[wallet-sync] rerender complete", { wallet: normalizedNextWallet, activeRoomId: activeRoomId || null });
      if(!opts.silent) showToast("wallet switched.");
    }

    async function syncWalletFromProvider(provider, opts = {}){
      if(!provider) return;
      const nextWallet = provider.publicKey?.toBase58?.() || provider.publicKey?.toString?.() || null;
      const prevWallet = connectedWallet;
      if(!nextWallet){
        await handleWalletChanged(null, { ...opts, source: opts.source || "sync-empty" });
        return;
      }
      if(nextWallet === prevWallet && !opts.forceRefresh) return;
      await handleWalletChanged(nextWallet, { ...opts, source: opts.source || "sync" });
    }

    async function reconcileWalletFromProvider(opts = {}){
      const provider = getProvider();
      if(!provider){
        clearConnectedWallet({ reason: "reconcile-provider-missing" });
        return;
      }
      const providerWallet = provider.publicKey?.toBase58?.() || provider.publicKey?.toString?.() || null;
      const isConnected = provider?.isConnected === true || !!providerWallet;
      if(!isConnected || !providerWallet){
        clearConnectedWallet({ reason: "reconcile-provider-disconnected" });
        return;
      }
      await syncWalletFromProvider(provider, { ...opts, source: opts.source || "reconcile" });
    }

    function bindWalletListeners(provider){
      if(!provider || typeof provider.on !== "function" || boundWalletProviders.has(provider)) return;
      provider.on("accountChanged", async (pubkey) => {
        console.log("[wallet-sync] accountChanged fired", { next: pubkey?.toBase58?.() || pubkey?.toString?.() || null });
        if(!pubkey){
          clearConnectedWallet({ reason: "accountChanged-null" });
          return;
        }
        await syncWalletFromProvider(provider, { source: "accountChanged" });
      });
      provider.on("connect", async () => {
        console.log("[wallet-sync] connect", provider.publicKey?.toBase58?.() || null);
        await syncWalletFromProvider(provider, { silent: true, source: "connect" });
      });
      provider.on("disconnect", () => {
        console.log("[wallet-sync] disconnect");
        clearConnectedWallet({ reason: "provider-disconnect" });
      });
      boundWalletProviders.add(provider);
    }

    document.addEventListener("visibilitychange", () => {
      if(document.visibilityState === "visible") reconcileWalletFromProvider({ silent: true });
    });
    window.addEventListener("focus", () => {
      reconcileWalletFromProvider({ silent: true });
    });

async function connectWallet(){
  closeWalletDropdown();
  const provider = getProvider();
  if(!provider) {
    const mobile=navigator.maxTouchPoints>0 && location.protocol==="https:";
    const room=location.hash.match(/^#\/(?:room|chat)\/p\w+$/)?.[0] || "";
    const target=location.origin+"/"+room;
    const link=$("walletHelpLink");
    link.href=mobile?"https://phantom.com/ul/browse/"+encodeURIComponent(target)+"?ref="+encodeURIComponent(location.origin):"https://phantom.com/download";
    link.textContent=mobile?"open Pingy in Phantom":"get Phantom";
    $("walletHelpHint").textContent=mobile?"Use Phantom’s in-app browser on Solana devnet. Drafts stay in the browser where you saved them.":"Use the Phantom browser extension and select Solana devnet before continuing.";
    $("walletHelp").showModal();
    return;
  }

  console.log("[pingy] provider object:", provider);
  console.log("[pingy] provider.isPhantom:", provider?.isPhantom);

  bindWalletListeners(provider);

  try{
    const resp = await providerConnect(provider);
    bindWalletListeners(provider);
    const nextWallet = resp && resp.publicKey ? resp.publicKey.toString() : null;
    if(!nextWallet) return;

    console.log("[pingy] provider.publicKey after connect:", provider?.publicKey?.toString?.() || provider?.publicKey);
    toast.classList.remove("on");

    if(!profile.wallet_first_seen_ms) profile.wallet_first_seen_ms = Date.now();

    saveProfileLocal();

    await syncWalletFromProvider(provider, { silent: true, forceRefresh: true, source: "connect-button" });
  } catch(err){
    console.error("[pingy] connect error:", err);
    const code = Number(err && err.code);
    if(code === 4001 || /reject/i.test(String(err && err.message || ""))){
      const rejectedMsg = String(err?.message || err || "wallet connection rejected.");
      showToast(rejectedMsg);
      return;
    }
    const msg = String(err?.message || err || "wallet connect failed");
    showToast(msg);
  }
}

async function disconnectWallet(){
  closeWalletDropdown();
  const provider = getProvider();
  if(provider && typeof provider.disconnect === "function"){
    try { await provider.disconnect(); }
    catch(e){ /* no-op */ }
  }
  clearConnectedWallet({ reason: "manual-disconnect" });
  showToast("disconnected.");
}

console.log("[pingy] DOM check connectBtn:", !!connectBtn);
if(connectBtn){
  connectBtn.addEventListener("click", () => {
    console.log("[pingy] connectBtn click");
    connectWallet();
  });
}
    themeToggleBtn?.addEventListener("click", toggleTheme);
    $("toastConnect").addEventListener("click", connectWallet);
    $("toastClose").addEventListener("click", () => toast.classList.remove("on"));
    homeBtn.addEventListener("click", () => navigateHash("home"));
    $("chatBackBtn")?.addEventListener("click", () => {
      if(activeRoomId) openRoom(activeRoomId);
      else navigateHash("home");
    });
    // Modals
    function openModal(backEl){ backEl.classList.add("on"); }
    function closeModal(backEl){ backEl.classList.remove("on"); }
    function wireModal(backEl, closeBtn){
      closeBtn.addEventListener("click", () => closeModal(backEl));
      backEl.addEventListener("click", (e) => { if(e.target === backEl) closeModal(backEl); });
    }
    wireModal($("profileBack"), $("profileClose"));
    $("profileDisconnect").addEventListener("click", () => { closeModal($("profileBack")); disconnectWallet(); });
    wireModal($("editProfileBack"), $("editProfileClose"));
    wireModal($("pingBack"), $("pingClose"));
    wireModal($("shareBack"), $("shareClose"));

    const visibleModalOverlays = Array.from(document.querySelectorAll(".modalBack"))
      .filter((el) => getComputedStyle(el).display !== "none")
      .map((el) => el.id);
    console.log("[pingy] visible modal overlays at init:", visibleModalOverlays);

    // Profile modal

    walletPill.addEventListener("click", () => {
      if(!connectedWallet) return;
      const next = !walletDropdown.classList.contains("on");
      setWalletDropdown(next);
    });
    walletProfileItem.addEventListener("click", () => {
      closeWalletDropdown();
      navigateHash("profile");
    });
    walletViewWalletItem.addEventListener("click", () => {
      if(!connectedWallet) return;
      closeWalletDropdown();
      window.open(getExplorerAccountUrl(connectedWallet), "_blank", "noopener,noreferrer");
    });
    walletCopyItem.addEventListener("click", async () => {
      if(!connectedWallet) return;
      await copyToClipboard(connectedWallet);
      closeWalletDropdown();
      showToast("address copied.");
    });
    walletDisconnectItem.addEventListener("click", () => {
      if(!connectedWallet) return;
      disconnectWallet();
    });
    document.addEventListener("click", (e) => {
      if(!walletMenu.contains(e.target)) closeWalletDropdown();
    });

    updateHeaderWalletUI();

    function saveUsername(){
      if(!connectedWallet) return showToast("connect wallet first.");
      const raw = ($("profileUsername").value || "").trim();
      const ok = /^[a-zA-Z0-9 _-]{0,20}$/.test(raw);
      if(!ok) return alert("username: letters/numbers/spaces/_/- (max 20).");
      profile.namesByWallet[connectedWallet] = raw;
      saveProfileLocal();
      $("profileHint").textContent = raw ? `saved: ${raw}` : "cleared. showing wallet instead.";
      updateHeaderWalletUI();
      if(activeRoomId) renderRoom(activeRoomId);
    }
    $("profileSave").addEventListener("click", saveUsername);
    $("profileUsername").addEventListener("keydown", (e) => {
      if(e.key === "Enter"){ e.preventDefault(); saveUsername(); }
    });



    function walletStatus(r, wallet){
      if(!wallet) return "";
      const snapshot = readRoomEscrowSnapshot(r);
      if(r.blockedWallets && r.blockedWallets[wallet]) return "denied";
      const status = snapshot.byWallet?.[wallet]?.status;
      if(status) return status;
      if(isCreator(r, wallet)) return "approved";
      return "";
    }
    function isApproved(r, wallet){ return walletStatus(r, wallet) === "approved"; }
    function getRoomApproverWallets(r){
      if(!r) return [];
      r.approverWallets = r.approverWallets || {};
      if(r.creator_wallet) r.approverWallets[r.creator_wallet] = true;

      const out = new Set();
      if(r.creator_wallet) out.add(r.creator_wallet);

      const onchainApprovers = state.onchain?.[r.id]?.approverWallets || r.onchain?.approverWallets || [];
      onchainApprovers.forEach((w) => { if(w) out.add(w); });
      Object.keys(r.approverWallets).forEach((w) => { if(r.approverWallets[w]) out.add(w); });

      for(const wallet of Array.from(out)){
        if(wallet !== r.creator_wallet && !isApproved(r, wallet)){
          out.delete(wallet);
          if(r.approverWallets[wallet]) delete r.approverWallets[wallet];
        }
      }

      if(r.creator_wallet) r.approverWallets[r.creator_wallet] = true;
      return Array.from(out);
    }
    function isApprover(r, wallet){
      if(!wallet) return false;
      return getRoomApproverWallets(r).includes(wallet);
    }

    function isPending(r, wallet){ return walletStatus(r, wallet) === "pending"; }

    function mosaicHtml(room){
      if(room && room.image){
        return `<div class="mosaic img" aria-hidden="true"><img src="${room.image}" alt=""/></div>`;
      }
      return `<div class="mosaic" aria-hidden="true">` + Array.from({length:9}).map(()=>`<i></i>`).join("") + `</div>`;
    }

    function cardInner(r){
      const phaseLabel=getDisplayedRoomPhaseLabel(r);
      if(r.state==="SPAWNING" && r.draft.mode==="spawn"){
        const p = spawnProgress01(r);
        const pct = Math.round(p * 100);
        const target = spawnTargetSol(r);
        const committed = getRoomTotalCommittedSol(r);
        const approvedCount = Number(r?.onchain?.approved_count || 0);
        const minApproved = minApprovedWalletsRequired(r);
        return `
          <div class="cardGrid pre">
            ${mosaicHtml(r)}
            <div style="min-width:0;">
              <div class="row" style="justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px;">
                <div class="name">${escapeText(r.name)} <span class="k">$${escapeText(r.ticker)}</span></div>
                <span class="k chipLine" style="margin-left:auto;">${phaseLabel} • ${roomLaunchLabel(r)}</span>
              </div>
              <div class="tiny subline">${escapeText(isPumpfunRoom(r) ? getDisplayedRoomSubline(r) : (r.desc || "prespawn chat open"))}</div>
              <div class="bar barActive barSpawn"><i style="width:${pct}%"></i></div>
              <div class="barRow">
                <div class="tiny">phase: ${phaseLabel}</div>
                <div class="pct">${pct}%</div>
              </div>
              <div class="tiny muted" style="margin-top:4px;">${committed.toFixed(3)} / ${target.toFixed(3)} SOL committed</div>
              <div class="tiny muted">${approvedCount} / ${minApproved} required wallets</div>
            </div>
          </div>
        `;
      }

      return `<div class="cardGrid pre">${mosaicHtml(r)}<div><div class="name">${escapeText(r.name)} <span class="k">$${escapeText(r.ticker)}</span></div><div class="muted">${phaseLabel}</div></div></div>`;
    }
    function renderExploreCard(r, where){
      const action = primaryActionForRoom(r);
      const el = document.createElement("div");
      el.className = "card";
      el.style.maxWidth = "none";
      el.style.minWidth = "unset";
      el.innerHTML = `
        ${cardInner(r)}
        <div class="row" style="justify-content:flex-end; margin-top:10px;">
          <button class="btn subtle" data-ping="${escapeText(r.id)}">${action.label}</button>
          <button class="btn subtle" title="share" data-share="${escapeText(r.id)}">↗</button>
        </div>
      `;
      el.addEventListener("dblclick", (ev) => {
        if(ev.target.closest("[data-ping],[data-share]")) return;
        openRoom(r.id);
      });
      el.querySelector("[data-ping]").addEventListener("click", () => {
        openRoom(r.id);
        if(action.opensTrade) setTimeout(() => openPingModal(r.id), 0);
      });
      el.querySelector("[data-share]").addEventListener("click", () => openShareModal(r.id));
      where.appendChild(el);
    }

    function matchesSearch(r, q){
      if(!q) return true;
      const s = q.toLowerCase();
      return r.name.toLowerCase().includes(s) || r.ticker.toLowerCase().includes(s) || (r.desc||"").toLowerCase().includes(s);
    }
    function roomRankKey(r){
      const m = { "SPAWNING":0, "BONDING":1, "BONDED":2 };
      return m[r.state] ?? 9;
    }
    function pctForRoom(r){
      return (r.state === "SPAWNING") ? spawnProgress01(r) :
             (r.state === "BONDING") ? 0 : 1;
    }

    function sortedLiveRooms(){
      return state.rooms
        .slice()
        .sort((a,b) => {
          const moverDelta = Number(state.movers.scores[b.id] || 0) - Number(state.movers.scores[a.id] || 0);
          if(Math.abs(moverDelta) > 0.0001) return moverDelta;
          const la = Number(a._lastActivity||0), lb = Number(b._lastActivity||0);
          if(lb !== la) return lb - la;
          const sa = roomRankKey(a), sb = roomRankKey(b);
          if(sa !== sb) return sa - sb;
          return pctForRoom(b) - pctForRoom(a);
        });
    }

    const homeCardElsByThreadId = new Map();

    function getOrCreateHomeCard(r){
      let el = homeCardElsByThreadId.get(r.id);
      if(!el){
        el = document.createElement("div");
        el.style.willChange = "transform";
        homeCardElsByThreadId.set(r.id, el);
      }
      updateHomeCard(el, r);
      return el;
    }

    function updateHomeCard(el, r){
      const action = primaryActionForRoom(r);
      const classes = ["card"];
      if(Date.now() < (r._pulseUntil||0)) classes.push("pulse");
      if(state.movers.active.has(r.id)) classes.push("isMover");
      if(state.movers.leadId === r.id) classes.push("isLeadMover");
      if(state.movers.shimmyId === r.id && Date.now() < Number(state.movers.shimmyUntil || 0)) classes.push("isShimmy");
      el.className = classes.join(" ");
      el.innerHTML = `
        ${cardInner(r)}
        <div class="row" style="justify-content:flex-end; margin-top:10px;">
          <button class="btn subtle small" data-ping="${escapeText(r.id)}">${action.label}</button>
          <button class="btn subtle small" title="share" data-share="${escapeText(r.id)}">↗</button>
        </div>
      `;
      el.addEventListener("dblclick", (ev) => {
        if(ev.target.closest("[data-ping],[data-share]")) return;
        openRoom(r.id);
      });
      el.querySelector("[data-ping]").addEventListener("click", () => {
        openRoom(r.id);
        if(action.opensTrade) setTimeout(() => openPingModal(r.id), 0);
      });
      el.querySelector("[data-share]").addEventListener("click", () => openShareModal(r.id));
    }

    function animateHomeReorder(container, liveRooms){
      const first = new Map();
      liveRooms.forEach((room) => {
        const existing = homeCardElsByThreadId.get(room.id);
        if(existing && existing.isConnected) first.set(room.id, existing.getBoundingClientRect());
      });

      liveRooms.forEach((room) => container.appendChild(getOrCreateHomeCard(room)));

      const flips = [];
      liveRooms.forEach((room) => {
        const el = homeCardElsByThreadId.get(room.id);
        const prev = first.get(room.id);
        if(!el || !prev) return;
        const next = el.getBoundingClientRect();
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if(Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        el.style.transition = "none";
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        flips.push(el);
      });

      if(!flips.length) return;
      requestAnimationFrame(() => {
        flips.forEach((el) => {
          el.style.transition = "transform 350ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 140ms ease, filter 140ms ease";
          el.style.transform = "translate(0, 0)";
        });
      });
    }

    let exploreQuery = "";


    function walletIsRelatedToRoom(room, wallet){
      if(!room || !wallet) return false;
      if(isCreator(room, wallet)) return true;
      if(state.walletBalances[wallet]?.depositsByThread?.[room.id]) return true;
      if(isApprover(room, wallet)) return true;
      if(normalizeDepositStatus(room.approval?.[wallet] || "")) return true;
      const grossCommittedSol = getWalletGrossCommittedSol(room, wallet);
      if(grossCommittedSol > 0) return true;
      const pos = room.positions?.[wallet] || {};
      if(Number(pos.token_balance || 0) > 0) return true;
      const onchainRow = room?.onchain?.byWallet?.[wallet] || state.onchain?.[room.id]?.byWallet?.[wallet] || null;
      if(onchainRow){
        if(getWalletGrossCommittedSol(room, wallet, onchainRow) > 0) return true;
        if(Number(onchainRow.spawn_token_allocation || 0) > 0) return true;
      }
      const msgs = state.chat?.[room.id] || [];
      if(msgs.some((m) => m && m.wallet === wallet)) return true;
      return false;
    }

    function getPingInboxRooms(){
      if(!connectedWallet) return [];
      return state.rooms
        .filter((room) => walletIsRelatedToRoom(room, connectedWallet))
        .slice()
        .sort((a, b) => {
          const aChat = (state.chat[a.id] || []).length ? Number(state.chat[a.id][state.chat[a.id].length - 1]?._ts || 0) : 0;
          const bChat = (state.chat[b.id] || []).length ? Number(state.chat[b.id][state.chat[b.id].length - 1]?._ts || 0) : 0;
          if(aChat !== bChat) return bChat - aChat;
          const aAct = Number(a._lastActivity || 0);
          const bAct = Number(b._lastActivity || 0);
          if(aAct !== bAct) return bAct - aAct;
          return 0;
        });
    }





    function getWalletPingReadState(){
      if(!connectedWallet) return { tsByRoom: {}, countByRoom: {} };
      if(!state.pingReadByWallet[connectedWallet]){
        state.pingReadByWallet[connectedWallet] = { tsByRoom: {}, countByRoom: {} };
      }
      return state.pingReadByWallet[connectedWallet];
    }

    function formatUnreadCountLabel(count){
      const n = Math.max(0, Number(count) || 0);
      if(n >= 1000) return "1000+";
      if(n >= 100) return "100+";
      if(n >= 50) return "50+";
      if(n >= 10) return "10+";
      return String(n);
    }

    function getUnreadCountForRoom(roomId){
      if(!roomId || !connectedWallet) return 0;
      const msgs = state.chat[roomId] || [];
      const readState = getWalletPingReadState();
      const readAfterTs = Number(readState.tsByRoom?.[roomId] || 0);
      const readAfterCount = Number(readState.countByRoom?.[roomId] || 0);
      return msgs.reduce((count, m, idx) => {
        if(!m || m.wallet === connectedWallet || m.wallet === "SYSTEM") return count;
        const msgTs = Number(m._ts || 0);
        if(msgTs > 0){
          if(msgTs <= readAfterTs) return count;
          return count + 1;
        }
        const msgIdx = idx + 1;
        if(msgIdx <= readAfterCount) return count;
        return count + 1;
      }, 0);
    }

    function markPingThreadRead(roomId){
      if(!roomId) return;
      const readState = getWalletPingReadState();
      readState.tsByRoom[roomId] = Date.now();
      const msgs = state.chat[roomId] || [];
      readState.countByRoom[roomId] = msgs.length;
    }

    function getTotalUnreadPingsCount(){
      const rooms = getPingInboxRooms();
      return rooms.reduce((sum, room) => sum + getUnreadCountForRoom(room.id), 0);
    }

    function updatePingsTabUnreadBadge(){
      const badge = $("pingsTabUnreadBadge");
      if(!badge) return;
      const unread = getTotalUnreadPingsCount();
      if(unread <= 0){
        badge.style.display = "none";
        badge.textContent = "0";
        return;
      }
      badge.style.display = "inline-flex";
      badge.textContent = formatUnreadCountLabel(unread);
    }

    function pingThreadPreviewText(room){
      const msgs = (state.chat[room?.id] || []).slice().reverse();
      const prefer = msgs.find((m) => m && m.wallet !== "SYSTEM" && m.kind !== "activity" && String(m.text || "").trim());
      if(prefer) return String(prefer.text).trim().slice(0, 90);
      const system = msgs.find((m) => m && String(m.text || "").trim());
      if(system) return String(system.text).trim().slice(0, 90);
      if(isPumpfunRoom(room)) return getDisplayedRoomPhaseLabel(room);
      if(room?.state === "SPAWNING") return "Spawn discussion active";
      if(room?.state === "BONDING") return "Market is live";
      if(room?.state === "BONDED") return "Graduated from bonding";
      return "Thread active";
    }

    function pingRelationshipMeta(room, wallet){
      if(!room || !wallet) return "";
      if(isCreator(room, wallet)) return "creator";
      if(isApprover(room, wallet)) return "approver";
      const position=state.walletBalances[wallet]?.depositsByThread?.[room.id];
      if(position?.claimable) return tokens(position.claimable)+" tokens to claim";
      if(position?.withdrawable_lamports) return sol(position.withdrawable_lamports)+" available to withdraw";
      const grossCommittedSol = getWalletGrossCommittedSol(room, wallet);
      if(grossCommittedSol > 0) return `your committed amount: ${grossCommittedSol.toFixed(3)} SOL`;
      const tokenBal = Number((room.positions?.[wallet]?.token_balance) || 0);
      if(tokenBal > 0) return "you hold this coin";
      return "participant";
    }

    function renderPingsView(){
      const wrap = $("pingsView");
      if(!wrap) return;
      wrap.innerHTML = "";

      if(!connectedWallet){
        wrap.innerHTML = `<div class="panel"><div class="muted">Connect wallet to view your pings.</div></div>`;
        return;
      }

      const rooms = getPingInboxRooms();
      if(!rooms.length){
        wrap.innerHTML = `<div class="panel"><div class="muted">No pings yet. Join, create, or approve a coin to populate this inbox.</div></div>`;
        return;
      }

      const list = document.createElement("div");
      list.className = "panel";
      rooms.forEach((room) => {
        const row = document.createElement("button");
        const unreadCount = getUnreadCountForRoom(room.id);
        row.type = "button";
        row.className = "pingRow";
        const img = room.image ? `<img src="${escapeText(room.image)}" alt="" />` : `<span>$${escapeText((room.ticker||"?").slice(0,2))}</span>`;
        row.innerHTML = `
          <div class="pingAvatar">${img}</div>
          <div class="pingMain">
            <div class="pingTitle">${escapeText(room.name)} <span class="muted">$${escapeText(room.ticker)}</span></div>
            <div class="pingPreview">${escapeText(pingThreadPreviewText(room))}</div>
            <div class="pingMeta muted tiny">${escapeText(pingRelationshipMeta(room, connectedWallet))}</div>
          </div>
          <div class="pingSide">
            <span class="k">${escapeText(lifecyclePhaseLabel(room.state))}</span>
            ${unreadCount > 0 ? `<span class="pinkCountBadge">${escapeText(formatUnreadCountLabel(unreadCount))}</span>` : `<span class="tiny muted">—</span>`}
          </div>
        `;
        row.addEventListener("click", () => openPingThread(room.id));
        list.appendChild(row);
      });
      wrap.appendChild(list);
      updatePingsTabUnreadBadge();
    }

    function openPingsInbox(){
      state.activePingThreadId = null;
      if(connectedWallet && config.storage) refreshWalletBalances(connectedWallet,{force:true}).then(renderPingsView);
      renderPingsView();
    }

    function openPingThread(threadId){
      state.activePingThreadId = threadId;
      markPingThreadRead(threadId);
      navigateHash("chat/" + encodeURIComponent(threadId));
      updatePingsTabUnreadBadge();
    }


    function setHomeTab(tab){
      const next = tab === "pings" || tab === "spawn" ? tab : "explore";
      state.activeHomeTab = next;

      const exploreTabPanel = $("exploreTabPanel");
      const spawnCoinTabPanel = $("spawnCoinTabPanel");
      const pingsTabPanel = $("pingsTabPanel");
      const pingsTabBtn = $("pingsTabBtn");
      const spawnCoinTabBtn = $("spawnCoinTabBtn");
      const exploreTabBtn = $("exploreTabBtn");
      if(exploreTabPanel) exploreTabPanel.style.display = next === "explore" ? "block" : "none";
      if(spawnCoinTabPanel) spawnCoinTabPanel.style.display = next === "spawn" ? "block" : "none";
      if(pingsTabPanel) pingsTabPanel.style.display = next === "pings" ? "block" : "none";
      if(next === "pings") openPingsInbox();

      if(pingsTabBtn){
        pingsTabBtn.setAttribute("aria-pressed", next === "pings" ? "true" : "false");
        pingsTabBtn.style.fontWeight = next === "pings" ? "700" : "400";
      }
      if(spawnCoinTabBtn){
        spawnCoinTabBtn.setAttribute("aria-pressed", next === "spawn" ? "true" : "false");
        spawnCoinTabBtn.style.fontWeight = next === "spawn" ? "700" : "400";
      }
      if(exploreTabBtn){
        exploreTabBtn.setAttribute("aria-pressed", next === "explore" ? "true" : "false");
        exploreTabBtn.style.fontWeight = next === "explore" ? "700" : "400";
      }
    }

    function runExploreSearch(){
      exploreQuery = ($("searchInput").value || "").trim();
      const searchClearBtn = $("searchClearBtn");
      if(searchClearBtn) searchClearBtn.style.display = exploreQuery ? "block" : "none";
      renderHome();
    }

    function clearExploreSearch({ focusInput = false } = {}){
      const searchInput = $("searchInput");
      if(searchInput) searchInput.value = "";
      exploreQuery = "";
      const searchClearBtn = $("searchClearBtn");
      if(searchClearBtn) searchClearBtn.style.display = "none";
      renderHome();
      if(focusInput && searchInput) searchInput.focus();
    }

    function renderHome(){
      const cardsRow = $("cardsRow");
      const exploreList = $("exploreList");
      if(!cardsRow || !exploreList) return;
      exploreList.innerHTML = "";
      if(state.activeHomeTab === "pings") renderPingsView();
      updatePingsTabUnreadBadge();

      // LIVE: never filtered by explore search
      const liveRooms = sortedLiveRooms();
      animateHomeReorder(cardsRow, liveRooms);
      const liveIds = new Set(liveRooms.map((r) => r.id));
      for(const [id, el] of homeCardElsByThreadId.entries()){
        if(!liveIds.has(id) && el.parentElement === cardsRow) cardsRow.removeChild(el);
      }

      if(!exploreQuery) return;

      const results = state.rooms
        .filter(r => matchesSearch(r, exploreQuery))
        .slice()
        .sort((a,b) => {
          const sa = roomRankKey(a), sb = roomRankKey(b);
          if(sa !== sb) return sa - sb;
          return pctForRoom(b) - pctForRoom(a);
        });

      if(results.length === 0){
        const d = document.createElement("div");
        d.className = "muted";
        d.textContent = "no results.";
        exploreList.appendChild(d);
        return;
      }

      results.forEach(r => renderExploreCard(r, exploreList));
    }

    $("searchInput").addEventListener("input", runExploreSearch);
    $("searchInput").addEventListener("keydown", (e) => {
      if(e.key === "Escape"){
        e.preventDefault();
        clearExploreSearch({ focusInput: true });
        return;
      }
      if(e.key === "Enter"){ e.preventDefault(); runExploreSearch(); }
    });
    $("searchClearBtn")?.addEventListener("click", () => clearExploreSearch({ focusInput: true }));
    $("pingsTabBtn")?.addEventListener("click", () => setHomeTab("pings"));
    $("spawnCoinTabBtn")?.addEventListener("click", () => setHomeTab("spawn"));
    $("exploreTabBtn")?.addEventListener("click", () => setHomeTab("explore"));
    mountCreateCoinInSpawnTab();
    setHomeTab("explore");
    updatePingsTabUnreadBadge();

    let nonce=crypto.randomUUID();
    function clearCreateForm(){
      nonce=crypto.randomUUID();
      for(const id of ["newName","newTicker","newDesc","newX","newTg","newWeb","newCommit","newImg","newBanner"]) $(id).value="";
      newImgData=newBannerData=null;
      setImagePreview("newImgPreview",null,"no coin image");
      setImagePreview("newBannerPreview",null,"no banner");
      updateCreateCoinSubmitState();
      void updateCreateCommitFeePreview();
    }
    const reviewWallet=Keypair.generate().publicKey.toString();
    function readForm(){
      const result=validateCreateLaunchConfig(getCreateLaunchConfig());
      check(result.ok,result.message);
      const c=result.config;
      if(c.launchPreset==="custom"){
        check(lamports($("customSpawnTargetSol").value)===c.spawnTargetLamports && Math.abs(c.maxWalletSharePct*100-c.maxWalletShareBps)<1e-7,
          "Use up to 9 decimals for SOL and 2 for the wallet percentage.");
      }
      return normalizeDraft({name:$("newName").value,symbol:$("newTicker").value,description:$("newDesc").value,
        mode:c.launchMode,preset:c.launchPreset,wallets:c.minApprovedWallets,target:c.spawnTargetLamports,bps:c.maxWalletShareBps,
        twitter:$("newX").value,telegram:$("newTg").value,website:$("newWeb").value,spend:lamports($("newCommit").value),
        image:newImgData,banner:newBannerData,creator:connectedWallet || reviewWallet,nonce});
    }
    $("restoreDraft").onclick=()=>run(async()=>{
      const d=await readDraft();
      check(d,"No draft on this device.");
      nonce=d.nonce;
      for(const [key,value] of Object.entries({newName:d.name,newTicker:d.symbol,newDesc:d.description,newX:d.twitter,
        newTg:d.telegram,newWeb:d.website,newCommit:d.spend?formatLamportsAsSol(d.spend):"",newLaunchMode:d.mode,newPreset:d.preset||"fast",
        customMinWallets:d.wallets,customSpawnTargetSol:d.target/1e9,customMaxWalletSharePct:d.bps/100})) $(key).value=value;
      newImgData=d.image;newBannerData=d.banner;
      $("newImg").value=$("newBanner").value="";
      setImagePreview("newImgPreview",newImgData,"no coin image");
      setImagePreview("newBannerPreview",newBannerData,"no banner");
      updateCreateLaunchModeUI();updateCreateCoinSubmitState();
      void updateCreateCommitFeePreview();
      $("newName").focus();
    });
    readDraft().then(d=>{$("restoreDraft").hidden=!d;}).catch(()=>{});
    function createCoinFromForm(){
      $("formError").textContent="";
      run(async()=>{
        try{
          const d=readForm();
          const group=d.mode==="spawn", wallet=connectedWallet;
          const setup=config.enabled?await setupCost(connection,group&&d.spend>0):null;
          const amounts=setup===null?null:funding(group?d.spend:0,setup);
          const cap=Math.floor(d.target*d.bps/10000);
          if(group && amounts) check(amounts.net<=cap,"Creator contribution exceeds the "+sol(cap)+" cap.");
          const canCreate=config.enabled && wallet;
          if(canCreate) {
            const {quoteBuy}=await import("./lib/pump.mjs");
            await quoteBuy(connection,d);
          }
          const lines=[
            d.description,[d.twitter,d.telegram,d.website].filter(Boolean).join(" · "),
            group ? "Community · "+d.wallets+" approved wallets · "+sol(d.target)+" target · "+sol(cap)+" per wallet maximum" :
              "Instant · No group contributions. Optional first buy of "+sol(d.spend)+" at launch.",
            wallet?"Creator · "+wallet:"Connect a wallet to assign the creator.",
            amounts?"Room creation · "+sol(amounts.total)+" including "+sol(setup)+" in account rent." :
              "Room costs will be checked when devnet is connected."+(group && d.spend?" Entered budget "+sol(d.spend)+".":""),
            group && amounts?"Contribution · "+sol(amounts.net)+" after the "+sol(amounts.fee)+" Pingy deposit fee.":"",
            group?"At launch · "+sol(Math.floor(d.target/100))+" Pingy fee. "+sol(d.target-Math.floor(d.target/100))+" goes to the Pump.fun buy. Participants claim their shares.":"",
            "Creating a room publishes these details. The token is created only after a separate Pump.fun approval. Network fees and launch account costs are extra."
          ];
          review({title:"Review room",name:d.name+" · $"+d.symbol,image:d.image,lines,draft:{...d,creator:wallet},
            action:wallet?"create devnet room":"connect wallet",confirm:canCreate ? async()=>{
              const id=await idFor(d), uri=uriFor(config.origin,id);
              check(setup===await setupCost(connection,group&&d.spend>0),"Setup cost changed. Go back and review the updated amount.");
              await saveDraft(d);
              await transact(wallet,await openIxs(id,d,uri,amounts.gross),{id,draft:d});
            }:config.enabled?async()=>{$("reviewDialog").close();await connectWallet();}:null});
        }catch(e){$("formError").textContent=e.message;throw e;}
      });
    }
    async function setCreatorCommitMax(){
      await run(async()=>{
        check(connectedWallet && config.enabled,"Connect a devnet wallet first.");
        const c=getCreateLaunchConfig();
        const [balance,setup]=await Promise.all([connection.getBalance(new PublicKey(connectedWallet)),setupCost(connection,true)]);
        const max=setup+computeGrossPositionInputForCommittedLamports(configWalletCapLamports(c));
        $("newCommit").value=formatLamportsAsSol(Math.max(0,Math.min(max,balance-20000)));
        await updateCreateCommitFeePreview();
      });
    }

    let setupQuotes={};
    async function updateCreateCommitFeePreview(){
      const seq=++createPreviewRequestSeq, group=getCreateLaunchMode()==="spawn";
      $("spendTitle").textContent=group?"creator budget · optional":"first buy · optional";
      $("spendHelp").textContent=group?"Leave blank to pay only room rent. A budget includes rent and your contribution.":"Your wallet buys directly at launch. Room rent is separate.";
      $("creatorTerms").textContent=group?"The 1% deposit fee is nonrefundable. A successful group launch costs another 1% of the approved pool. Network fees are separate.":"Pump.fun fees, account rent and Solana network fees may apply.";
      $("newCommitMaxBtn").hidden=!group || !config.enabled;
      $("createCoinBtn").textContent="review room";
      const out=$("newCommitFeePreview");
      try{
        const input=lamports($("newCommit").value);
        if(!config.enabled){out.textContent="Preview only · No funds will move.";return;}
        const withDeposit=group && input>0;
        const setup=await (setupQuotes[withDeposit] ||= setupCost(connection,withDeposit));
        if(seq!==createPreviewRequestSeq)return;
        const model=funding(group?input:0,setup);
        out.textContent="Room rent "+sol(setup)+(group?" · Fee "+sol(model.fee)+" · Committed "+sol(model.net):" · Buy at launch "+sol(input));
      }catch(e){setupQuotes={};if(seq===createPreviewRequestSeq)out.textContent=e.message;}
    }


    $("createCoinBtn").addEventListener("click", createCoinFromForm);

    let lastPresetBeforeCustom = "fast";
    let createPreviewRequestSeq = 0;

    $("newCommit")?.addEventListener("input", () => { void updateCreateCommitFeePreview(); });
    $("newCommitMaxBtn")?.addEventListener("click", setCreatorCommitMax);

    if($("newLaunchMode")){
      $("newLaunchMode").addEventListener("change", () => {
        updateCreateLaunchModeUI();
        void updateCreateCommitFeePreview();
      });
    }

    if($("newPreset")){
      $("newPreset").addEventListener("change", () => {
        const next = selectedPresetKey();
        if(next === "custom"){
          prefillCustomLaunchInputsFromPreset(lastPresetBeforeCustom);
        } else {
          lastPresetBeforeCustom = next;
        }
        updatePresetCapHint();
        void updateCreateCommitFeePreview();
      });

      ["customMinWallets", "customSpawnTargetSol", "customMaxWalletSharePct"].forEach((id) => {
        const el = $(id);
        if(!el) return;
        el.addEventListener("input", () => {
          updatePresetCapHint();
          void updateCreateCommitFeePreview();
        });
      });
    }

    if($("newPreset")) $("newPreset").value = "fast";
    if($("newLaunchMode")) $("newLaunchMode").value = "spawn";
    updateCreateLaunchModeUI();
    void updateCreateCommitFeePreview();

    // NOTE: v22 UI removed "newRoomBtn" on explore; keep handler optional
    const newRoomBtn = $("newRoomBtn");
    if(newRoomBtn){
      newRoomBtn.addEventListener("click", () => {
        if(!connectedWallet) return showToast("connect wallet first.");
        setHomeTab("spawn");
        $("newName").focus();
      });
    }

    function profileRouteWallet(){
      const raw = (location.hash || "").replace(/^#\/?/, "");
      const parts = raw.split("/").filter(Boolean);
      if(parts[0] !== "profile") return null;
      const walletFromRoute = parts[1] ? decodeURIComponent(parts[1]) : "";
      return walletFromRoute || connectedWallet;
    }

    const DEFAULT_PROFILE_AVATAR = "./assets/IMG_1566.png";

    function appendAvatarImage(target, src){
      if(!target || !src) return false;
      const im = document.createElement("img");
      im.src = src;
      im.alt = "";
      target.appendChild(im);
      return true;
    }

    function renderProfileAvatar(wallet, dataUrl){
      const avatar = $("profileAvatar");
      avatar.innerHTML = "";
      if(appendAvatarImage(avatar, dataUrl || DEFAULT_PROFILE_AVATAR)) return;
      avatar.textContent = shortWallet(wallet || "wallet").slice(0,1).toUpperCase();
    }

    function setActiveProfileTab(tab){
      activeProfileTab = tab;
      renderProfilePage();
    }

    function profileBalanceStatusLabel(status){
      if(status === "pending") return "pending approval";
      if(status === "approved") return "approved";
      if(status === "rejected") return "rejected";
      if(status === "withdrawn") return "withdrawn";
      if(status === "converted") return "converted";
      return status || "unknown";
    }

    async function renderProfileTabs(wallet){
      const content = $("profileTabContent");
      const tabButtons = {
        balances: $("profileTabBalances"),
        coins: $("profileTabCoins"),
        rewards: $("profileTabRewards"),
        followers: $("profileTabFollowers"),
      };
      Object.entries(tabButtons).forEach(([tab, btn]) => {
        if(btn) btn.classList.toggle("active", tab === activeProfileTab);
      });
      if(!content) return;

      if(!wallet){
        content.innerHTML = '<div class="muted">connect wallet to view tab details.</div>';
        return;
      }

      if(activeProfileTab === "balances"){
        let snapshot = state.walletBalances[wallet] || null;
        if(!snapshot){
          snapshot = await refreshWalletBalances(wallet);
        } else {
          refreshWalletBalances(wallet);
        }
        if(profileRouteWallet() !== wallet) return;
        if(!snapshot){
          content.innerHTML = '<div class="muted">loading balances…</div>';
          return;
        }

        const sol = Number(snapshot.nativeSol || 0);

        const sections = document.createElement("div");
        sections.className = "profileTabList";

        if(snapshot.error || snapshot.deposits_error || snapshot.tokens_error){
          const partial = document.createElement("div");
          partial.className = "muted tiny";
          partial.textContent = "Balances partial (offline)";
          sections.appendChild(partial);
        }

        const solRow = document.createElement("div");
        solRow.className = "btn subtle profileTabRow";
        solRow.innerHTML = `<span><b>${sol.toFixed(4)} SOL</b></span><span class="muted tiny">devnet</span>`;
        sections.appendChild(solRow);

        const escrowsHeader = document.createElement("div");
        escrowsHeader.className = "muted tiny";
        escrowsHeader.textContent = isNativeLaunchBackend() ? "Pingy escrows" : "Pingy launch vaults";
        sections.appendChild(escrowsHeader);

        const deposits = Object.values(snapshot.depositsByThread || {}).filter(d=>d.withdrawable_lamports>0);
        if(!deposits.length){
          const none = document.createElement("div");
          none.className = "muted tiny";
          none.textContent = isNativeLaunchBackend() ? "no escrow positions" : "no launch contributions";
          sections.appendChild(none);
        } else {
          deposits.forEach((deposit) => {
            const room = roomById(deposit.threadId);
            const row = document.createElement("div");
            row.className = "btn subtle profileTabRow";
            const left = document.createElement("span");
            const contributionLabel = isNativeLaunchBackend() ? profileBalanceStatusLabel(deposit.status) : `launch contribution • ${profileBalanceStatusLabel(deposit.status)}`;
            left.innerHTML = `${escapeText(room ? `${room.name} $${room.ticker}` : deposit.threadId)} <span class="muted tiny">${escapeText(contributionLabel)} • ${formatLamportsAsSol(deposit.withdrawable_lamports)} SOL</span>`;
            const right = document.createElement("span");
            right.style.display = "inline-flex";
            right.style.gap = "6px";
            const openBtn = document.createElement("button");
            openBtn.className = "btn subtle small";
            openBtn.type = "button";
            openBtn.textContent = "open";
            openBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              navigateHash("room/" + encodeURIComponent(deposit.threadId));
            });
            right.appendChild(openBtn);
            if(room && connectedWallet === wallet && config.enabled && deposit.withdrawable_lamports>0){
              const unpingBtn = document.createElement("button");
              unpingBtn.className = "btn subtle small";
              unpingBtn.type = "button";
              unpingBtn.textContent = "withdraw";
              unpingBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                openUnpingModal(room.id);
              });
              right.appendChild(unpingBtn);
            }
            row.appendChild(left);
            row.appendChild(right);
            sections.appendChild(row);
          });
        }

        const spawnHeader = document.createElement("div");
        spawnHeader.className = "muted tiny";
        spawnHeader.textContent = isNativeLaunchBackend() ? "Spawn allocations" : "Launch allocations";
        sections.appendChild(spawnHeader);

        const spawnAllocations = getWalletSpawnAllocations(wallet, snapshot);
        if(!spawnAllocations.length){
          const none = document.createElement("div");
          none.className = "muted tiny";
          none.textContent = isNativeLaunchBackend() ? "no spawn allocations" : "no launch allocations";
          sections.appendChild(none);
        } else {
          spawnAllocations.forEach((allocationRow) => {
            const row = document.createElement("div");
            row.className = "btn subtle profileTabRow";
            const left = document.createElement("div");
            left.style.display = "flex";
            left.style.flexDirection = "column";
            left.style.gap = "2px";
            const line1 = document.createElement("span");
            line1.innerHTML = `${escapeText(allocationRow.roomName)} <span class="muted">$${escapeText(allocationRow.roomTicker)}</span>`;
            const line2 = document.createElement("span");
            line2.className = "muted tiny";
            line2.textContent = `${tokens(allocationRow.claimable)} claimable`;
            left.appendChild(line1);
            left.appendChild(line2);
            row.appendChild(left);

            if(allocationRow.claimable > 0){
              const right = document.createElement("span");
              right.style.display = "inline-flex";
              right.style.gap = "6px";
              const openBtn = document.createElement("button");
              openBtn.className = "btn subtle small";
              openBtn.type = "button";
              openBtn.textContent = "open room";
              openBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                navigateHash("room/" + encodeURIComponent(allocationRow.roomId));
              });
              right.appendChild(openBtn);
              row.appendChild(right);
            }

            sections.appendChild(row);
          });
        }

        const tokens = snapshot.tokenBalances || [];
        const pingyTokens = tokens.filter((token) => !!token.roomId);
        const otherTokens = tokens.filter((token) => !token.roomId);

        const pingyHeader = document.createElement("div");
        pingyHeader.className = "muted tiny";
        pingyHeader.textContent = "Pingy tokens";
        sections.appendChild(pingyHeader);

        if(!pingyTokens.length){
          const none = document.createElement("div");
          none.className = "muted tiny";
          none.textContent = "no Pingy tokens";
          sections.appendChild(none);
        } else {
          pingyTokens.forEach((token) => {
            const room = roomById(token.roomId);
            const row = document.createElement("div");
            row.className = "btn subtle profileTabRow";
            const left = document.createElement("span");
            left.innerHTML = `${escapeText(room ? `${room.name} $${room.ticker}` : shortWallet(token.mint))} <span class="muted tiny">${Number(token.amount || 0).toLocaleString()}</span>`;
            row.appendChild(left);
            const right = document.createElement("span");
            right.style.display = "inline-flex";
            right.style.gap = "6px";
            const openBtn = document.createElement("button");
            openBtn.className = "btn subtle small";
            openBtn.type = "button";
            openBtn.textContent = "open";
            openBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              navigateHash("room/" + encodeURIComponent(room.id));
            });
            right.appendChild(openBtn);
            row.appendChild(right);
            sections.appendChild(row);
          });
        }

        const otherHeader = document.createElement("div");
        otherHeader.className = "muted tiny";
        otherHeader.textContent = "Other SPL tokens";
        sections.appendChild(otherHeader);

        if(!otherTokens.length){
          const none = document.createElement("div");
          none.className = "muted tiny";
          none.textContent = "no other SPL tokens";
          sections.appendChild(none);
        } else {
          const maxVisible = 5;
          let expanded = false;
          const wrapper = document.createElement("div");
          const toggleBtn = document.createElement("button");
          toggleBtn.className = "btn subtle small";
          toggleBtn.type = "button";
          const renderOther = () => {
            wrapper.innerHTML = "";
            const visible = expanded ? otherTokens : otherTokens.slice(0, maxVisible);
            visible.forEach((token) => {
              const row = document.createElement("div");
              row.className = "btn subtle profileTabRow";
              row.innerHTML = `<span>${escapeText(shortWallet(token.mint))} <span class="muted tiny">${Number(token.amount || 0).toLocaleString()}</span></span>`;
              wrapper.appendChild(row);
            });
            if(otherTokens.length > maxVisible){
              toggleBtn.textContent = expanded
                ? "other wallet tokens ▾"
                : `other wallet tokens ▸ (${otherTokens.length})`;
            }
          };
          if(otherTokens.length > maxVisible){
            toggleBtn.addEventListener("click", () => {
              expanded = !expanded;
              renderOther();
            });
            sections.appendChild(toggleBtn);
          }
          renderOther();
          sections.appendChild(wrapper);
        }

        content.innerHTML = "";
        content.appendChild(sections);
        return;
      }

      if(activeProfileTab === "coins"){
        const rooms = state.rooms.filter(r => r.creator_wallet === wallet);
        if(!rooms.length){
          content.innerHTML = '<div class="muted">no coins created yet.</div>';
          return;
        }
        const list = document.createElement("div");
        list.className = "profileTabList";
        rooms.forEach((r) => {
          const row = document.createElement("button");
          row.className = "btn subtle profileTabRow";
          row.type = "button";
          row.innerHTML = `<span>${escapeText(r.name)} <span class="muted">$${escapeText(r.ticker)}</span></span><span class="muted">view</span>`;
          row.addEventListener("click", () => navigateHash("room/" + encodeURIComponent(r.id)));
          list.appendChild(row);
        });
        content.innerHTML = "";
        content.appendChild(list);
        return;
      }

      if(activeProfileTab === "rewards"){
        content.innerHTML = '<div class="muted">creator rewards coming soon.</div>';
        return;
      }

      const all = profile.followsByWallet || {};
      const followers = Object.keys(all).filter((followerWallet) => all[followerWallet] && all[followerWallet][wallet]);
      if(!followers.length){
        content.innerHTML = '<div class="muted">no followers yet.</div>';
        return;
      }
      const list = document.createElement("div");
      list.className = "profileTabList";
      followers.forEach((followerWallet) => {
        const row = document.createElement("button");
        row.className = "btn subtle profileTabRow";
        row.type = "button";
        row.innerHTML = `<span>${escapeText(displayName(followerWallet))}</span><span class="muted">${escapeText(shortWallet(followerWallet))}</span>`;
        row.addEventListener("click", () => navigateHash("profile/" + encodeURIComponent(followerWallet)));
        list.appendChild(row);
      });
      content.innerHTML = "";
      content.appendChild(list);
    }

    function renderProfilePage(){
      const wallet = profileRouteWallet();
      if(!wallet){
        $("profileNameOut").textContent = "not connected";
        $("profileWalletOut").textContent = "connect wallet to view profile.";
        $("profileBioOut").textContent = "no bio yet.";
        $("profileSolscanLink").href = "https://solscan.io";
        $("profileSocialOut").style.display = "none";
        $("followersCountOut").textContent = "0";
        $("followingCountOut").textContent = "0";
        $("createdCountOut").textContent = "0";
        $("profileActionBtn").textContent = "edit profile";
        $("profileActionBtn").disabled = true;
        renderProfileAvatar("", "");
        renderProfileTabs("");
        return;
      }

      const details = getProfileDetails(wallet);
      $("profileNameOut").textContent = displayName(wallet);
      $("profileWalletOut").textContent = shortWallet(wallet);
      $("profileBioOut").textContent = details.bio || "no bio yet.";
      $("profileSolscanLink").href = getExplorerAccountUrl(wallet);
      if(details.social){
        const social = $("profileSocialOut");
        social.style.display = "inline-flex";
        social.href = details.social;
      } else {
        $("profileSocialOut").style.display = "none";
      }
      $("followersCountOut").textContent = String(followerCount(wallet));
      $("followingCountOut").textContent = String(followCount(wallet));
      $("createdCountOut").textContent = String(createdCoinsCount(wallet));
      renderProfileAvatar(wallet, details.image || "");
      renderProfileTabs(wallet);

      const isSelf = !!connectedWallet && connectedWallet === wallet;
      const actionBtn = $("profileActionBtn");
      if(isSelf){
        actionBtn.textContent = "edit profile";
        actionBtn.disabled = false;
      } else {
        actionBtn.disabled = !connectedWallet;
        actionBtn.textContent = isFollowing(connectedWallet, wallet) ? "unfollow" : "follow";
      }
    }

    function openEditProfileModal(){
      if(!connectedWallet) return showToast("connect wallet first.");
      const details = getProfileDetails(connectedWallet);
      editProfileImageData = "";
      $("editProfileImage").value = "";
      $("editProfileName").value = profile.namesByWallet[connectedWallet] || "";
      $("editProfileBio").value = details.bio || "";
      $("editProfileSocial").value = details.social || "";

      const prev = $("editProfileImagePreview");
      prev.innerHTML = "";
      if(details.image){
        const im = document.createElement("img");
        im.src = details.image;
        im.alt = "";
        prev.appendChild(im);
      } else {
        prev.innerHTML = '<span class="muted">no image</span>';
      }

      openModal($("editProfileBack"));
    }

    let editProfileImageData = "";
    $("editProfileImage").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if(!f) return;
      if(!String(f.type||"").startsWith("image/")) return alert("please choose an image file.");
      if(f.size > 1500000) return alert("image too large (max 1.5 MB).");
      const reader = new FileReader();
      reader.onload = () => {
        editProfileImageData = String(reader.result || "");
        const prev = $("editProfileImagePreview");
        prev.innerHTML = "";
        const im = document.createElement("img");
        im.src = editProfileImageData;
        im.alt = "";
        prev.appendChild(im);
      };
      reader.readAsDataURL(f);
    });

    $("editProfileSave").addEventListener("click", () => {
      if(!connectedWallet) return showToast("connect wallet first.");
      const rawName = ($("editProfileName").value || "").trim();
      if(rawName && !/^[a-zA-Z0-9 _-]{1,32}$/.test(rawName)) return alert("display name: letters/numbers/spaces/_/- (max 32).");
      profile.namesByWallet[connectedWallet] = rawName;
      const curDetails = getProfileDetails(connectedWallet);
      setProfileDetails(connectedWallet, {
        image: editProfileImageData || curDetails.image || "",
        bio: $("editProfileBio").value || "",
        social: safeLink($("editProfileSocial").value || "", "website") || ""
      });
      saveProfileLocal();
      updateHeaderWalletUI();
      closeModal($("editProfileBack"));
      renderProfilePage();
      renderHome();
      if(activeRoomId) renderRoom(activeRoomId);
    });

    $("profileTabBalances").addEventListener("click", () => setActiveProfileTab("balances"));
    $("profileTabCoins").addEventListener("click", () => setActiveProfileTab("coins"));
    $("profileTabRewards").addEventListener("click", () => setActiveProfileTab("rewards"));
    $("profileTabFollowers").addEventListener("click", () => setActiveProfileTab("followers"));

    $("profileActionBtn").addEventListener("click", () => {
      const wallet = profileRouteWallet();
      if(!wallet) return;
      if(!connectedWallet) return showToast("connect wallet first.");

      if(wallet === connectedWallet){
        openEditProfileModal();
        return;
      }

      const map = getFollowingMap(connectedWallet);
      if(map[wallet]) delete map[wallet];
      else map[wallet] = true;
      saveProfileLocal();
      renderProfilePage();
    });

    // Room view
    function openRoom(roomId){
      activeRoomId = roomId;
      setView("room");
      renderRoom(roomId);
      {
        refreshRoomOnchainSnapshot(roomId, { force: true }).then(() => {
          if(activeRoomId === roomId) renderRoom(roomId);
        });
      }

      const h = "#/room/" + encodeURIComponent(roomId);
      if(location.hash !== h) history.replaceState(null,"",h);
    }

    function renderChatRoom(roomId, { skipRoomRender = false } = {}){
      const r = roomById(roomId);
      if(!r) return;
      if(!skipRoomRender) renderRoom(roomId);
      const chatRoomTitle = $("chatRoomTitle");
      const chatRoomMeta = $("chatRoomMeta");
      const chatRoomCoinAvatar = $("chatRoomCoinAvatar");
      const snapshot = readRoomEscrowSnapshot(r);
      const approvedCount = Number(r?.onchain?.approved_count || snapshot.approvedWallets?.length || 0);
      const pendingCount = Number(snapshot?.pendingWallets?.length || 0);
      const memberCount = Math.max(approvedCount + pendingCount, 1);
      if(chatRoomTitle) chatRoomTitle.textContent = `${r.name}  $${r.ticker}`;
      if(chatRoomMeta) chatRoomMeta.textContent = `${memberCount} member${memberCount === 1 ? "" : "s"}`;
      if(chatRoomCoinAvatar){
        if(r.image){
          chatRoomCoinAvatar.innerHTML = `<img src="${r.image}" alt="" />`;
        } else {
          chatRoomCoinAvatar.innerHTML = `<img src="${DEFAULT_PROFILE_AVATAR}" alt="" />`;
        }
      }
    }

    function openChatRoom(roomId){
      activeRoomId = roomId;
      state.activePingThreadId = roomId;
      setView("chat");
      void refreshMessages(roomId);
      renderChatRoom(roomId);
      {
        refreshRoomOnchainSnapshot(roomId, { force: true }).then(() => {
          if(activeRoomId === roomId && chatView?.classList.contains("on")) renderChatRoom(roomId);
        });
      }
      const h = "#/chat/" + encodeURIComponent(roomId);
      if(location.hash !== h) history.replaceState(null,"",h);
    }

    function formatChatTimestampLabel(rawTs){
      const raw = String(rawTs || "").trim();
      const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
      if(!match) return raw || "—";
      const hours24 = Number(match[4] || 0);
      const minutes = match[5] || "00";
      const hours12 = ((hours24 + 11) % 12) + 1;
      const suffix = hours24 >= 12 ? "PM" : "AM";
      return `${hours12}:${minutes} ${suffix}`;
    }

    function renderWalletAvatar(target, wallet, { clickable = false } = {}){
      if(!target) return;
      const details = getProfileDetails(wallet);
      target.innerHTML = "";
      if(!appendAvatarImage(target, details.image || DEFAULT_PROFILE_AVATAR)){
        target.textContent = shortWallet(wallet || "wallet").slice(0, 1).toUpperCase();
      }
      if(clickable && wallet){
        target.title = displayName(wallet);
        target.addEventListener("click", () => openProfile(wallet));
      }
    }

    function shareLink(roomId){
      const base = location.origin + location.pathname;
      return base + "#/room/" + encodeURIComponent(roomId);
    }
    function openShareModal(roomId){
      $("shareOut").value = shareLink(roomId);
      openModal($("shareBack"));
    }
    $("shareCopy").addEventListener("click", () => copyToClipboard($("shareOut").value||""));
    let pingersOpen = false;
    function updatePingersToggleLabel(roomId){
      const toggle = $("pingersToggle");
      if(!toggle) return;
      const tri = pingersOpen ? "▾" : "▸";
      const r = roomById(roomId || activeRoomId);
      const snapshot = r ? readRoomEscrowSnapshot(r) : null;
      const pendingCount = Number(snapshot?.pendingWallets?.length || 0);
      const pendingSuffix = pendingCount > 0 ? ` (${pendingCount} pending)` : "";
      toggle.textContent = `pingers ${tri}${pendingSuffix}`;
    }
    const pingersToggle = $("pingersToggle");
    if(pingersToggle){
      pingersToggle.addEventListener("click", () => {
        pingersOpen = !pingersOpen;
        updatePingersToggleLabel(activeRoomId);
        const content = $("pingersContent");
        if(content) content.style.display = pingersOpen ? "block" : "none";
      });
    }

    function renderChat(roomId){
      const box = $("chatBox");
      if(!box) return;
      const prevScrollTop = box.scrollTop;
      const prevScrollHeight = box.scrollHeight;
      const prevClientHeight = box.clientHeight;
      const wasNearBottom = (prevScrollHeight - (prevScrollTop + prevClientHeight)) <= 32;
      box.innerHTML = "";
      const msgs = state.chat[roomId] || [];
      const r = roomById(roomId);

      const isApprovalSystemMessage = (m) => (
        !!m
        && m.wallet === "SYSTEM"
        && m.kind === "system_approval"
        && !!m.approvedWallet
      );
      const isVisibleSystemMessage = (m) => {
        if(!m || m.wallet !== "SYSTEM") return false;
        if(isApprovalSystemMessage(m)) return true;
        const text = String(m.text || "").trim();
        if(!text) return false;
        if(m.kind === "system_activity" && /submitted a (buy|sell) tx on-chain/i.test(text)) return false;
        return true;
      };
      const isTradeActivityText = (text) => {
        const t = String(text || "");
        if(!t) return false;
        if(/^bought .* tokens for .* SOL gross/i.test(t)) return true;
        if(/^sold .* tokens for .* SOL gross/i.test(t)) return true;
        if(/^withdrew .* SOL \(full (escrow|launch contribution) withdrawal, returned to wallet\)\.?$/i.test(t)) return true;
        return false;
      };
      const isMainChatMessage = (m) => {
        if(!m) return false;
        if(m.wallet === "SYSTEM") return isVisibleSystemMessage(m);
        if(m.kind === "activity") return false;
        if(m.kind!=="chat" && isTradeActivityText(m.text)) return false;
        return true;
      };

      const visibleMsgs = msgs.filter(isMainChatMessage);
      if(!visibleMsgs.length){
        const empty = document.createElement("div");
        empty.className = "muted tiny";
        empty.textContent = "No chat yet. Start the thread here.";
        box.appendChild(empty);
      }

      visibleMsgs.forEach((m) => {
        const row = document.createElement("div");
        const isSys = (m.wallet === "SYSTEM");
        const isMine = !isSys && connectedWallet && getNormalizedWallet(m.wallet) === getNormalizedWallet(connectedWallet);
        row.className = `msg${isSys ? " systemMsg" : ""}${isMine ? " mine" : ""}`;
        const nm = isSys ? "system" : displayName(m.wallet);
        const nameHtml = isSys ? `<strong>${escapeText(nm)}</strong>` : escapeText(nm);
        const timeLabel = formatChatTimestampLabel(m.ts);

        let extras = "";
        if(!isSys && r){
          const wallet = m.wallet;
          if(isApprover(r, wallet)) extras += `<span class="k">approver</span>`;
          else if(isApproved(r, wallet)) extras += `<span class="k">pinger</span>`;
          else if(isPending(r, wallet)) extras += `<span class="k">pending approval</span>`;

          const thread = state.onchain?.[roomId] || {};
          if(thread.byWallet?.[wallet]){
            console.log("[pingy] deposit status runtime", {
              wallet,
              rawStatus: thread.byWallet[wallet].status,
              rawStatusType: typeof thread.byWallet[wallet].status,
              normalizedStatus: statusToString(thread.byWallet[wallet].status),
            });
          }
        }

        const systemClass = isApprovalSystemMessage(m) ? "sysApprovalLine" : "";
        row.innerHTML = `
          ${isSys || isMine ? "" : `<button class="msgAvatar" type="button" title="open profile"></button>`}
          <div class="msgBubbleWrap">
            <div class="msgBubble ${isSys ? "systemBubble" : ""} ${isMine ? "mine" : ""}">
              <div class="who">
                <div class="whoTop">
                  ${isSys ? "" : `<button class="copyBtn" title="copy wallet">⧉</button>`}
                  <span class="whoName">${nameHtml}</span>
                </div>
              </div>
              <div class="text ${isSys ? "sysLine" : ""} ${systemClass}">${escapeText(m.text)}</div>
              <div class="msgContextLine">
                <div class="msgRoleChips">${extras}</div>
                <div class="ts">${escapeText(timeLabel)}</div>
              </div>
            </div>
          </div>
        `;

        if(!isSys){
          renderWalletAvatar(row.querySelector(".msgAvatar"), m.wallet, { clickable: true });
          const whoName = row.querySelector(".whoName");
          if(whoName){
            whoName.innerHTML = "";
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "walletLink";
            btn.textContent = displayName(m.wallet);
            btn.addEventListener("click", () => openProfile(m.wallet));
            whoName.appendChild(btn);
          }
          row.querySelector(".copyBtn").addEventListener("click", () => copyToClipboard(m.wallet));
        }

        if(isApprovalSystemMessage(m)){
          const textNode = row.querySelector(".text");
          if(textNode){
            textNode.innerHTML = "";
            const whoBtn = document.createElement("button");
            whoBtn.type = "button";
            whoBtn.className = "walletLink";
            whoBtn.textContent = displayName(m.approvedWallet);
            whoBtn.addEventListener("click", () => openProfile(m.approvedWallet));
            textNode.appendChild(whoBtn);
            textNode.appendChild(document.createTextNode(" was approved as a pinger"));
          }
        }

        box.appendChild(row);
      });

      if(wasNearBottom){
        box.scrollTop = box.scrollHeight;
      } else {
        const scrollDelta = box.scrollHeight - prevScrollHeight;
        box.scrollTop = Math.max(0, prevScrollTop + scrollDelta);
      }
    }

    let chatBusy=false;
    const chatSequence=new Map();
    async function refreshMessages(id) {
      if(!config.storage || !id)return;
      const seq=(chatSequence.get(id)||0)+1;
      chatSequence.set(id,seq);
      try{
        const {messages}=await json("/api/chat?id="+encodeURIComponent(id));
        if(chatSequence.get(id)!==seq)return;
        state.chat[id]=messages.map(m=>({kind:"chat",wallet:m.wallet,text:m.text,_ts:Date.parse(m.created_at),
          ts:new Date(m.created_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}));
        if(activeRoomId===id && chatView.classList.contains("on")){
          $("chatStatus").textContent="Public discussion · Sign each post with your wallet. No SOL is spent.";
          renderChat(id);
          markPingThreadRead(id);
        }
      }catch{
        if(activeRoomId===id)$("chatStatus").textContent="Messages unavailable. Will retry automatically.";
      }
    }
    function setComposerState(r){
      const enabled=!!connectedWallet && config.enabled && !chatBusy;
      $("msgInput").disabled=!enabled;
      $("sendBtn").disabled=!enabled;
      $("msgInput").placeholder=chatBusy?"signing…":!connectedWallet?"connect wallet":enabled?"public message":"read-only";
    }

    function autoSizeComposer(){
      const input = $("msgInput");
      if(!input) return;
      const computed = window.getComputedStyle(input);
      const lineHeight = parseFloat(computed.lineHeight) || 16;
      const paddingTop = parseFloat(computed.paddingTop) || 0;
      const paddingBottom = parseFloat(computed.paddingBottom) || 0;
      const borderTop = parseFloat(computed.borderTopWidth) || 0;
      const borderBottom = parseFloat(computed.borderBottomWidth) || 0;
      const minHeight = Math.ceil(lineHeight + paddingTop + paddingBottom + borderTop + borderBottom);
      const maxHeight = Math.ceil((lineHeight * 6) + paddingTop + paddingBottom + borderTop + borderBottom);
      input.style.height = `${minHeight}px`;
      const nextHeight = Math.max(minHeight, Math.min(input.scrollHeight, maxHeight));
      input.style.height = `${nextHeight}px`;
      input.style.overflowY = input.scrollHeight > maxHeight ? "auto" : "hidden";
    }

    function resetComposer(){
      const input = $("msgInput");
      if(!input) return;
      input.value = "";
      autoSizeComposer();
    }


    async function reviewLaunch(r){
      const wallet=connectedWallet;
      status("Checking the room and quoting the first buy…");
      const s=await refreshRoomOnchainSnapshot(r.id,{force:true});
      const message=launchBlock(r.draft,s,wallet);
      check(!message,r.loadError||message);
      const {quoteBuy}=await import("./lib/pump.mjs");
      const quote=await quoteBuy(connection,r.draft);
      const mint=Keypair.generate();
      const group=r.draft.mode==="spawn";
      const ixs=await launchIxs(r.id,r.draft,r.uri,mint.publicKey,quote);
      const fee=Math.floor(r.draft.target/100);
      status("Simulating the launch and estimating wallet costs…");
      const {cost}=await preflight({rpc:connection,wallet,ixs,mint,table:config.table});
      check(activeRoomId===r.id && connectedWallet===wallet,"Room or wallet changed. Review again.");
      status("");
      review({title:"Review Pump.fun launch",name:r.name+" · $"+r.ticker,image:r.image,
        lines:["Creator · "+wallet,"New mint · "+mint.publicKey.toBase58(),
          group?s.count+" approved wallets · "+sol(s.allocated)+" allocated · "+sol(fee)+" Pingy launch fee":"Instant launch · creator wallet only",
          "Pump.fun buy · "+sol(quote.spend)+(quote.spend?" · Minimum "+tokens(quote.minimum)+" tokens":""),
          group?"Tokens go to the room vault. Approved participants claim their share. Unallocated funds remain refundable.":"Any first-buy tokens go to your wallet.",
          "Estimated debit from your wallet · "+sol(cost)+(group?" in addition to the group funds.":" including any first buy."),
          "Estimate includes account rent and network fees. This creates a devnet token only."],
        action:"launch on devnet",confirm:async()=>{
          const latest=await fetchState(connection,r);
          check(!launchBlock(r.draft,latest,wallet) && latest.count===s.count &&
            s.approvedWallets.every(w=>s.byWallet[w].allocated_lamports===latest.byWallet[w]?.allocated_lamports),
            "Room changed. Review the launch again.");
          await transact(wallet,ixs,{id:r.id},mint,cost);
        }});
    }
    function roomAction(r,action,user){
      return run(async()=>{
        const wallet=connectedWallet;
        check(wallet && config.enabled,"Connect a devnet wallet first.");
        const s=await fetchState(connection,r);
        const row=s.byWallet[user||wallet];
        check(row,"No active deposit found.");
        if(user) check(wallet===r.creator_wallet && !s.live,"Only the creator can moderate an open room.");
        if(action==="unping_withdraw") check(row.withdrawable_lamports>0,"No withdrawable contribution.");
        if(action==="claim_pump") check(s.live && row.allocated_lamports>0,"No claim available.");
        const ix=await actionIx(action,r.id,wallet,{user,mint:s.mint});
        const remaining=r.draft.target-s.allocated-Math.max(0,r.draft.wallets-s.count-1);
        const proposed=Math.min(row.committed_lamports,Math.max(0,remaining));
        if(action==="approve_user")check(proposed>0,"The room has no space for this approval.");
        const titles={approve_user:"Approve contribution",deny_pending:"Deny contribution",revoke_approved_user:"Remove approval",claim_pump:"Claim tokens",unping_withdraw:"Withdraw contribution"};
        closeModal($("pingBack"));
        review({title:titles[action],name:r.name+" · $"+r.ticker,image:r.image,
          lines:[user||wallet,action==="claim_pump"?claimMessage(s,row):"Contribution · "+sol(row.committed_lamports),
            action==="approve_user"?"This approval would allocate "+sol(proposed)+" and leave "+sol(row.committed_lamports-proposed)+" unallocated.":"",
            user?"Pending or removed contributions can be withdrawn by their owners. Only allocated SOL participates.":
              "Closing the deposit returns its account rent. Network fees apply. The deposit fee is nonrefundable."],
          action:"confirm in wallet",confirm:async()=>{
            const current=await fetchState(connection,r);
            const now=current.byWallet[user||wallet];
            check(now?.status===row.status && now.committed_lamports===row.committed_lamports && current.live===s.live && (!user || current.count===s.count && current.allocated===s.allocated),"Deposit changed. Review again.");
            await transact(wallet,[ix],{id:r.id});
          }});
      });
    }
    const approveWallet=(id,w)=>roomAction(roomById(id),"approve_user",w);
    const denyWallet=(id,w)=>roomAction(roomById(id),"deny_pending",w);
    const removeApprovedFromSpawn=(id,w)=>roomAction(roomById(id),"revoke_approved_user",w);
    function claimMessage(s,row){
      const amount=claimAmount(s,row);
      return "Claim "+tokens(amount)+" tokens"+(row.refundable_lamports?" and "+sol(row.refundable_lamports)+" unallocated SOL":"")+". Token account rent may apply.";
    }
    function renderLaunch(r,s){
      const data=r.onchain, live=!!data?.live, group=r.draft.mode==="spawn";
      const me=s.byWallet[connectedWallet], creator=isCreator(r,connectedWallet);
      const canClaim=live && me?.allocated_lamports>0;
      $("claimSpawnBtn").disabled=!config.enabled || working;
      $("withdrawBtn").disabled=!config.enabled || working;
      const reason=launchBlock(r.draft,data,connectedWallet);
      const needs=group && !live;
      $("launchNext").textContent=r.loadError || reason || "Ready. Review the Pump.fun launch and approve in your wallet.";
      $("pumpLaunchBtn").hidden=!!reason || !creator || !config.enabled || !!r.loadError;
      $("pumpLaunchBtn").disabled=working;
      $("manageBtn").hidden=!group || live;
      $("manageBtn").textContent=creator?"review pingers ("+s.pendingWallets.length+" pending)":"view pingers";
      $("withdrawBtn").hidden=!me?.withdrawable_lamports;
      $("withdrawBtn").textContent="withdraw "+sol(me?.withdrawable_lamports||0);
      $("phaseLabel").textContent=!reason ? "Ready for launch" : getDisplayedRoomPhaseLabel(r);
      $("statePill").textContent=live?"Devnet":reason?"Room":"Ready";
      $("phaseBar").parentElement.hidden=!needs;
      $("phaseBar").style.width=(100*spawnProgress01(r))+"%";
      $("spawnProgressLine").textContent=group?
        sol(data?.allocated||0)+" of "+sol(r.draft.target)+" allocated · "+(data?.count||0)+" approved wallets (minimum "+r.draft.wallets+") · "+sol(Math.floor(r.draft.target*r.draft.bps/10000))+" max per wallet":
        "Instant · "+sol(r.draft.spend)+" creator buy";
      $("launchTrustLines").textContent="Creator "+r.creator_wallet+" · "+(group?
        "1% per deposit and 1% on successful launch. Approved allocations determine each share. The last claim receives any rounding remainder.":
        "Direct creation with no community funds.")+" Only devnet is enabled.";
      $("marketPanel").hidden=!live;
      if(live) {
        $("tokenAddrPill").textContent=data.mint;
        $("tokenAddrPill").href=explorerAddressUrl(data.mint);
        $("copyTokenBtn").onclick=()=>copyToClipboard(data.mint);
        $("distributionSummary").textContent=group?data.claims+" of "+data.count+" claims · "+tokens(data.claimed)+" of "+tokens(data.tokens)+" tokens claimed":"Direct launch confirmed.";
      }
      $("spawnSuccessPanel").style.display=live?"block":"none";
      $("spawnSuccessTitle").textContent="Pump.fun token created on devnet";
      $("spawnSuccessText").textContent=canClaim?claimMessage(data,me):me?.withdrawable_lamports?"You can withdraw your unused contribution.":"No outstanding claim for this wallet.";
      $("spawnSuccessActions").style.display=canClaim?"flex":"none";
      $("meLine").textContent=!connectedWallet?"Connect to check your position.":me?
        me.status+" · "+sol(me.allocated_lamports)+" allocated · "+sol(me.refundable_lamports)+" unallocated":"";
      const dock=$("roomPingDockBtn");
      const ready=!reason && creator;
      const full=group && (data?.allocated>=r.draft.target || capacity(r,data||{live:false,count:0,allocated:0},connectedWallet)<=0);
      const action=!connectedWallet?"connect":live ? (canClaim && config.enabled ? "claim" : me?.withdrawable_lamports && config.enabled ? "withdraw" : "mint")
        :ready?"launch":!group?"wait":creator && s.pendingWallets.length?"manage":full?"wait":"ping";
      dock.dataset.action=action;
      dock.textContent={connect:"connect wallet",claim:"claim tokens",withdraw:"withdraw unused SOL",mint:"view devnet mint",
        launch:"review Pump.fun launch",wait:reason || "waiting for contributions",manage:"review pending wallets",ping:"ping"}[action];
      dock.disabled=working || action==="wait" || (!["connect","mint"].includes(action) && (!config.enabled || !!r.loadError || !data));
    }
    $("reviewDialog").addEventListener("cancel",e=>{if(working)e.preventDefault();});
    $("walletHelpClose").onclick=()=>$("walletHelp").close();
    $("reviewClose").onclick=()=>$("reviewDialog").close();
    $("recoverTx").onclick=()=>run(async()=>finished(await recover(connection)));
    $("setupTable").onclick=()=>run(async()=>{
      const wallet=connectedWallet;
      check(config.setupWallet===wallet,"Connect the configured setup wallet.");
      const setup=await setupTable(connection,wallet,config.origin);
      review({title:"Create devnet address table",name:"Pingy setup",lines:[setup.table.toBase58(),
        "One-time table rent "+sol(setup.rent)+" plus network fee. No coin is created."],
        confirm:()=>transact(wallet,setup.ixs,{table:setup.table.toBase58()})});
    });
    $("refreshExternalStatusBtn").onclick=()=>run(async()=>{await refreshRoomFromChain();renderRoom(activeRoomId);});
    $("moreRooms").onclick=()=>run(()=>loadRooms("",true));
    $("pumpLaunchBtn").onclick=()=>run(()=>reviewLaunch(roomById(activeRoomId)));
    $("manageBtn").onclick=()=>{
      openChatRoom(activeRoomId);
      if(!pingersOpen)$("pingersToggle").click();
    };
    $("withdrawBtn").onclick=()=>roomAction(roomById(activeRoomId),"unping_withdraw");
    $("claimSpawnBtn").onclick=()=>roomAction(roomById(activeRoomId),"claim_pump");
    $("roomPingDockBtn").onclick=()=>{
      const r=roomById(activeRoomId);
      const action=$("roomPingDockBtn").dataset.action;
      if(action==="connect")return connectWallet();
      const target={claim:"claimSpawnBtn",withdraw:"withdrawBtn",mint:"tokenAddrPill",launch:"pumpLaunchBtn",manage:"manageBtn"}[action];
      if(target)return $(target).click();
      if(action==="ping")openPingModal(r.id);
    };
    function renderRoom(roomId){
      const r = roomById(roomId);
      if(!r) return;

      $("roomTitle").textContent = r.name + "  $" + r.ticker;
      const roomMeta = $("roomMeta");
      roomMeta.textContent = "";
      roomMeta.appendChild(document.createTextNode("creator: "));
      const creatorLink = document.createElement("a");
      creatorLink.href = "#/profile/" + encodeURIComponent(r.creator_wallet);
      creatorLink.style.textDecoration = "underline";
      creatorLink.style.color = "inherit";
      creatorLink.textContent = displayName(r.creator_wallet);
      creatorLink.title = r.creator_wallet || "";
      creatorLink.addEventListener("click", (e) => {
        e.preventDefault();
        navigateHash("profile/" + encodeURIComponent(r.creator_wallet));
      });
      roomMeta.appendChild(creatorLink);
      roomMeta.appendChild(document.createTextNode(` • created: ${r.created_at} • launch: ${roomLaunchLabel(r)}`));

      // coin info panel
      $("roomInfoPanel").hidden=!(r.desc || Object.values(r.socials).some(Boolean));
      $("roomDescOut").hidden=!r.desc;
      $("roomDescOut").textContent = r.desc;
      const sWrap = $("roomSocialsOut");
      sWrap.innerHTML = "";
      const addLink = (label, url) => {
        if(!url) return;
        const a = document.createElement("a");
        a.className = "linkBtn";
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = label;
        sWrap.appendChild(a);
      };
      addLink("x", r.socials?.x || "");
      addLink("tg", r.socials?.tg || "");
      addLink("web", r.socials?.web || "");
      sWrap.hidden=!sWrap.children.length;

      $("shareBtn").onclick = () => openShareModal(roomId);

      const snapshot = readRoomEscrowSnapshot(r);
      const pending = (snapshot.pendingWallets || []).slice();
      const pingers = (snapshot.approvedWallets || []).slice();
      const approvers = getRoomApproverWallets(r);
      const isAdmin=isCreator(r,connectedWallet) && !snapshot.live && config.enabled && !r.loadError;
      const canModerateApprovals=isAdmin;
      syncLaunchTrustPanel(roomId);
      renderLaunch(r,snapshot);
      const pendingList = $("pendingList");
      const pingersList = $("pingersList");
      const approversList = $("approversList");
      const isInstantLaunch = roomLaunchMode(r) === "instant";
      const pingersPanel = $("chatPingersPanel");
      if(pingersPanel) pingersPanel.style.display = isInstantLaunch ? "none" : "block";

      const makeWalletRow = (wallet, walletRow = {}, actions = []) => {
        const row = document.createElement("div");
        row.className = "row";
        row.style.marginTop = "4px";
        row.style.justifyContent = "space-between";
        row.style.alignItems = "center";

        const left = document.createElement("div");
        left.className = "tiny";
        left.innerHTML = "";
        const walletBtn = document.createElement("button");
        walletBtn.type = "button";
        walletBtn.className = "walletLink";
        walletBtn.textContent = displayName(wallet);
        walletBtn.addEventListener("click", () => openProfile(wallet));
        left.appendChild(walletBtn);
        left.appendChild(document.createTextNode(` • ${sol(walletRow.allocated_lamports || 0)} allocated · ${sol(walletRow.refundable_lamports || 0)} unallocated`));

        const right = document.createElement("div");
        right.className = "row";
        right.style.gap = "6px";

        actions.forEach((action) => {
          const btn = document.createElement("button");
          btn.className = "btn subtle small";
          btn.textContent = action.label;
          if(action.disabled){
            btn.disabled = true;
            btn.title = action.title || "coming soon";
          } else {
            btn.addEventListener("click", action.onClick);
          }
          right.appendChild(btn);
        });

        row.appendChild(left);
        if(actions.length > 0) row.appendChild(right);
        return row;
      };

      if(pendingList && !isInstantLaunch){
        pendingList.innerHTML = "";
        if(!canModerateApprovals){
          const e = document.createElement("span");
          e.className = "muted tiny";
          e.textContent = "creator/approver only";
          pendingList.appendChild(e);
        } else if(pending.length === 0){
          const e = document.createElement("span");
          e.className = "muted tiny";
          e.textContent = "none";
          pendingList.appendChild(e);
        } else {
          pending.forEach((w) => {
            const row = makeWalletRow(
              w,
              snapshot.byWallet?.[w] || {},
              [
                { label: "approve", onClick: () => approveWallet(roomId, w) },
                { label: "Deny", onClick: () => denyWallet(roomId, w) }
              ]
            );
            pendingList.appendChild(row);
          });
        }
      }

      if(pingersList && !isInstantLaunch){
        pingersList.innerHTML = "";
        if(pingers.length === 0){
          const e = document.createElement("span");
          e.className = "muted tiny";
          e.textContent = "none";
          pingersList.appendChild(e);
        } else {
          pingers.forEach((w) => {
            const actions = [];
            if(isAdmin){
              actions.push({ label: "Remove from spawn", onClick: () => removeApprovedFromSpawn(roomId, w) });
            }
            pingersList.appendChild(makeWalletRow(w, snapshot.byWallet?.[w] || {}, actions));
          });
        }
      }

      if(approversList && !isInstantLaunch){
        approversList.innerHTML = "";
        if(approvers.length === 0){
          const e = document.createElement("span");
          e.className = "muted tiny";
          e.textContent = "none";
          approversList.appendChild(e);
        } else {
          approvers.forEach((w) => {
            const actions = [];
            approversList.appendChild(makeWalletRow(w, snapshot.byWallet?.[w] || {}, actions));
          });
        }
      }

      if(!isInstantLaunch) updatePingersToggleLabel(roomId);

      // room banner + image (if provided)
      const bannerEl = $("roomBanner");
      if(bannerEl){
        if(r.banner){
          bannerEl.style.display = "block";
          bannerEl.innerHTML = `<img src="${r.banner}" alt="" />`;
        } else {
          bannerEl.style.display = "none";
          bannerEl.innerHTML = "";
        }
      }

      const imgEl = $("roomImg");
      if(imgEl){
        if(r.image){
          imgEl.innerHTML = `<img src="${r.image}" alt="" />`;
          imgEl.classList.add("img");
        } else {
          imgEl.innerHTML = `<span class="muted" style="display:block;padding:10px 6px;">—</span>`;
        }
      }
      setComposerState(r);
      renderChat(roomId);
      if(chatView?.classList.contains("on") && activeRoomId === roomId) renderChatRoom(roomId, { skipRoomRender: true });
    }

    // Ping / Unping flow
    // Use an explicit room id for modals so home-card clicks can't race view changes.
    let modalRoomId = null;


    function setPingActionMode(mode){
      const nextMode = mode === "unping" ? "unping" : "ping";
      const pingModePingBtn = $("pingModePingBtn");
      const pingModeUnpingBtn = $("pingModeUnpingBtn");
      const pingPanel = $("pingPanel");
      const unpingPanel = $("unpingPanel");
      const pingConfirm = $("pingConfirm");
      const unpingConfirm = $("unpingConfirm");
      if(pingModePingBtn){
        pingModePingBtn.classList.toggle("active", nextMode === "ping");
        pingModePingBtn.classList.toggle("subtle", nextMode !== "ping");
        pingModePingBtn.setAttribute("aria-pressed", nextMode === "ping" ? "true" : "false");
      }
      if(pingModeUnpingBtn){
        pingModeUnpingBtn.classList.toggle("active", nextMode === "unping");
        pingModeUnpingBtn.classList.toggle("subtle", nextMode !== "unping");
        pingModeUnpingBtn.setAttribute("aria-pressed", nextMode === "unping" ? "true" : "false");
      }
      if(pingPanel) pingPanel.style.display = nextMode === "ping" ? "block" : "none";
      if(unpingPanel) unpingPanel.style.display = nextMode === "unping" ? "block" : "none";
      if(pingConfirm) pingConfirm.style.display = nextMode === "ping" ? "inline-block" : "none";
      if(unpingConfirm) unpingConfirm.style.display = nextMode === "unping" ? "inline-block" : "none";
    }
    function formatLamportsAsSol(lamports){
      return (Math.max(0, Number(lamports || 0)) / LAMPORTS_PER_SOL).toFixed(9).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
    }
    let pingWallet, depositRent=0;
    function capacity(r,s,wallet){
      const row=s?.byWallet?.[wallet];
      if(s.live||["revoked","rejected"].includes(row?.status))return 0;
      const cap=Math.floor(r.draft.target*r.draft.bps/10000);
      const left=cap-(row?.committed_lamports||0);
      const reserve=Math.max(0,r.draft.wallets-s.count-(row?.allocated_lamports?0:1));
      return Math.max(0,Math.min(left,r.draft.target-s.allocated-reserve));
    }
    function updatePingFeePreview(){
      const preview=$("pingFeePreview");
      try{
        const n=lamports($("pingAmount").value);
        const model=funding(n);
        preview.textContent="Fee "+sol(model.fee)+" · Contribution "+sol(model.net)+" · Account rent "+sol(depositRent)+" · Total before network fee "+sol(n+depositRent);
        $("pingConfirm").disabled=!n || n>state.maxPingLamports;
      }catch(e){preview.textContent=e.message;$("pingConfirm").disabled=true;}
    }
    function openPingModal(id,mode="ping"){
      if(mode==="unping")return roomAction(roomById(id),"unping_withdraw");
      run(async()=>{
        check(connectedWallet && config.enabled,"Connect a devnet wallet first.");
        const wallet=connectedWallet, r=roomById(id);
        const [s,balance,rent]=await Promise.all([fetchState(connection,r),connection.getBalance(new PublicKey(wallet)),
          connection.getMinimumBalanceForRentExemption(sizes.deposit)]);
        check(wallet===connectedWallet && !s.live && r.draft.mode==="spawn","Room or wallet changed. Review again.");
        setRoomState(r,s);
        const row=s.byWallet[wallet];
        depositRent=row?0:rent;
        const max=Math.min(computeGrossPositionInputForCommittedLamports(capacity(r,s,wallet)),balance-depositRent-20000);
        check(max>1,"No capacity or insufficient devnet SOL for rent and fees.");
        pingWallet=wallet;modalRoomId=id;
        state.maxPingLamports=max;
        $("pingRoomLine").textContent=r.name+" · $"+r.ticker;
        $("pingModalHelp").textContent="The 1% deposit fee is nonrefundable. Only approved allocations count. The group pays 1% at launch. Network fees are separate.";
        $("pingAllocationHint").textContent="Maximum deposit "+sol(max)+".";
        $("pingAmount").value="";
        $("pingModeUnpingBtn").hidden=!row;
        $("unpingAmount").value=sol(row?.withdrawable_lamports||0);
        setPingActionMode("ping");updatePingFeePreview();openModal($("pingBack"));
      });
    }
    const openUnpingModal=id=>openPingModal(id,"unping");
    $("pingModePingBtn").onclick=()=>setPingActionMode("ping");
    $("pingModeUnpingBtn").onclick=()=>setPingActionMode("unping");
    $("pingAmount").oninput=updatePingFeePreview;
    $("pingMaxBtn").onclick=()=>{$("pingAmount").value=formatLamportsAsSol(state.maxPingLamports);updatePingFeePreview();};
    $("pingConfirm").onclick=()=>run(async()=>{
      const r=roomById(modalRoomId), wallet=pingWallet;
      check(wallet===connectedWallet,"Wallet changed. Reopen the contribution.");
      const gross=lamports($("pingAmount").value);
      const s=await fetchState(connection,r);
      check(gross>0 && gross<=state.maxPingLamports && funding(gross).net<=capacity(r,s,wallet) &&
        Boolean(s.byWallet[wallet])===!depositRent,"Room changed or amount too high. Reopen the contribution.");
      await transact(wallet,[await actionIx("ping_deposit",r.id,wallet,{gross})],{id:r.id});
    });
    $("unpingConfirm").onclick=()=>roomAction(roomById(modalRoomId),"unping_withdraw");
    roomContextToggleBtn?.addEventListener("click", () => {
      if(!activeRoomId) return;
      if(chatView?.classList.contains("on")) openRoom(activeRoomId);
      else openChatRoom(activeRoomId);
    });
    $("sendBtn").addEventListener("click", async () => {
      const id=activeRoomId, wallet=connectedWallet, provider=getProvider();
      const text=$("msgInput").value.trim();
      if(!id || !wallet || !text || chatBusy || !config.enabled)return;
      chatBusy=true;
      setComposerState();
      try{
        check(typeof provider?.signMessage==="function","Use a wallet that supports signing messages.");
        const post={id,wallet,text,time:Date.now()};
        const {signature}=await provider.signMessage(chatPayload(config.origin,post),"utf8");
        check(wallet===connectedWallet && activeRoomId===id,"Room or wallet changed. Message cancelled.");
        await json("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({...post,signature:Buffer.from(signature).toString("base64")})});
        if(activeRoomId===id)resetComposer();
        await refreshMessages(id);
        renderPingsView();
      }catch(e){showToast(e.message);}
      finally{chatBusy=false;setComposerState();}
    });
    $("msgInput").addEventListener("input", () => {
      autoSizeComposer();
    });
    $("msgInput").addEventListener("keydown", (e) => {
      if(e.key === "Enter" && !e.shiftKey){
        e.preventDefault();
        $("sendBtn").click();
      }
    });
    autoSizeComposer();

    const LEGAL_PAGES = {
      privacy: {
        title: "Privacy Policy",
        body: `
          <p>We collect your wallet address, on-chain transaction data, basic usage analytics (if any), and optional display name details you provide.</p>
          <p>We do not collect passwords or seed phrases.</p>
          <p>Cookies/localStorage are used for UI preferences and local app behavior.</p>
          <p>We do not share your information except with service providers (if any) needed to operate the app.</p>
          <p>Room details, images, signed chat posts and their wallet addresses are public. Only upload material intended to stay public.</p>
        `,
      },
      terms: {
        title: "Terms of Service",
        body: `
          <p>This app and its content are not financial advice.</p>
          <p>You are responsible for your trades, wallet decisions, and wallet security.</p>
          <p>Tokens and on-chain participation involve risk, including volatility and potential loss.</p>
          <p>Prohibited behavior includes spam, abuse, and attempts to harm the app or other users.</p>
          <p>Limitation of liability: use is at your own risk to the maximum extent allowed by law.</p>
          <p>We may change these terms over time by posting updated terms in-app.</p>
        `,
      },
      fees:{title:"Devnet fees",body:"Room setup requires Solana rent. Pingy charges a nonrefundable 1% on deposits, rounded up to a lamport, plus 1% of a successfully launched community pool, rounded down. Instant direct buys skip both Pingy fees. Pump.fun fees, network fees and token account rent may apply. Participants claim their proportional tokens and unused SOL."},
      revenue:{title:"Devnet",body:"Test fees accrue to the program fee vault. Test SOL has no monetary value."}
    };
    function renderLegalPage(key){
      const page = LEGAL_PAGES[key];
      if(!page){
        setView("home");
        renderHome();
        return;
      }
      setView("legal");
      $("legalTitle").textContent = page.title;
      $("legalContent").innerHTML = page.body;
    }

    // Hash routing
    function handleHash(){
      const h = (location.hash || "").replace(/^#/, "");
      console.log("[pingy] handleHash:", h || "<empty>");
      if(!h){
        setView("home");
        renderHome();
        return;
      }

      const clean = h.replace(/^\//, "");
      const parts = clean.split("/").filter(Boolean);

      if(parts[0] === "home"){
        setView("home");
        setHomeTab("explore");
        renderHome();
        return;
      }

      if(parts[0] === "profile"){
        setView("profile");
        renderProfilePage();
        return;
      }

      if(parts[0] === "chat" && parts[1]){
        const ridFromPath = decodeURIComponent(parts[1]);
        const r = roomById(ridFromPath);
        if(r){
          openChatRoom(ridFromPath);
          return;
        }
      }

      if(["privacy", "terms", "fees", "revenue"].includes(parts[0])){
        renderLegalPage(parts[0]);
        return;
      }

      if(parts[0] === "room" && parts[1]){
        const ridFromPath = decodeURIComponent(parts[1]);
        const r = roomById(ridFromPath);
        if(r){
          openRoom(ridFromPath);
          return;
        }
      }

      const params = new URLSearchParams(clean);
      const rid = params.get("room");
      if(rid){
        const r = roomById(rid);
        if(r){
          openRoom(rid);
          return;
        }
      }

      setView("home");
    }
    window.addEventListener("hashchange", handleHash);
    document.addEventListener("keydown", (e) => { if(e.key === "Escape") closeWalletDropdown(); });

    async function initializeNetwork(){
      try{
        config=await loadSettings(connection);
        if(config.storage){
          await loadRooms();
          const linked=location.hash.match(/^#\/(?:room|chat)\/(p\w+)$/)?.[1];
          if(linked && !roomById(linked))await loadRooms(linked);
          handleHash();
        }
      }catch(e){config={enabled:false,message:"Preview only · "+e.message};}
      $("onchainBannerText").textContent=config.message;
      $("setupTable").hidden=!(connectedWallet && config.setupWallet===connectedWallet && !config.table);
      await updateCreateCommitFeePreview();
      const record=await pending().catch(()=>null);
      if(record){
        status("A transaction needs confirmation. Check its status before retrying.");
        txLink(record.signature);
        $("recoverTx").hidden=false;
      }
    }
    void initializeNetwork();
    async function tick(){
      if(document.hidden || working)return;
      if(activeRoomId && (roomView.classList.contains("on") || chatView.classList.contains("on"))){
        const id=activeRoomId;
        if(chatView.classList.contains("on"))void refreshMessages(id);
        await refreshRoomOnchainSnapshot(id);
        if(activeRoomId===id)renderRoom(id);
      }
      if(profileView.classList.contains("on")){
        if(activeProfileTab==="balances") await refreshWalletBalances(profileRouteWallet());
        renderProfilePage();
      }
    }
    if(!location.hash) navigateHash("home");
    (async () => {
      const provider = getProvider();
      if(!provider) return;
      bindWalletListeners(provider);
      try{
        const resp = await providerConnect(provider, { onlyIfTrusted: true });
        if(resp && resp.publicKey){
          setConnectedWallet(resp.publicKey.toBase58());
          await refreshRoomFromChain();
    refreshWalletViews();
        }
      } catch(e){
        // ignore untrusted/no-session restore failures
      }
    })();
    handleHash();
    setInterval(tick,12000);
    window.__PINGY_READY__ = true;
    console.log("[pingy] init complete");
    }

    let initStarted = false;
    function startInit(){
      if(initStarted) return;
      initStarted = true;
      init().catch(reportFatal);
    }

    if(document.readyState === "loading"){
      window.addEventListener("DOMContentLoaded", startInit, { once: true });
    } else {
      startInit();
    }