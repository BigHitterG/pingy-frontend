//! Pump rooms share deposits with the original program, but never create its
//! curve accounts. Escrow only funds a fixed Pump instruction, never a relayer.
use super::*;
use anchor_lang::solana_program::{
    instruction::{get_stack_height, AccountMeta, Instruction, TRANSACTION_LEVEL_STACK_HEIGHT},
    program::invoke_signed,
    sysvar::instructions::{self, load_current_index_checked, load_instruction_at_checked},
};
use anchor_spl::{
    associated_token,
    token_2022::{self, Token2022},
    token_interface,
};

pub const COMMUNITY: u8 = 2;
pub const DIRECT: u8 = 3;
const PUMP: Pubkey = pubkey!("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P");
const WSOL: Pubkey = pubkey!("So11111111111111111111111111111111111111112");
const CREATE: [u8; 8] = [214, 144, 76, 236, 95, 139, 49, 180];
const BUY: [u8; 8] = [225, 247, 80, 30, 213, 179, 132, 136];

#[account]
pub struct PumpReceipt {
    pub create_hash: [u8; 32],
    pub mint: Pubkey,
    pub tokens: u64,
    pub claimed: u64,
    pub claims: u32,
    pub launched_at: i64,
}
impl PumpReceipt {
    pub const LEN: usize = 32 + 32 + 8 + 8 + 4 + 8;
}

#[derive(Accounts)]
#[instruction(thread_id: String)]
pub struct OpenPumpRoom<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Thread::LEN,
        seeds = [b"thread", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub thread: Box<Account<'info, Thread>>,
    #[account(init, payer = admin, space = 8 + ThreadEscrow::LEN,
        seeds = [b"escrow", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub escrow: Account<'info, ThreadEscrow>,
    #[account(init, payer = admin, space = 8 + PumpReceipt::LEN,
        seeds = [b"pump", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub receipt: Account<'info, PumpReceipt>,
    #[account(init_if_needed, payer = admin, space = 8 + FeeVault::SIZE, seeds = [b"fee_vault"], bump)]
    pub fee_vault: Account<'info, FeeVault>,
    pub system_program: Program<'info, System>,
}

pub fn open(
    ctx: Context<OpenPumpRoom>,
    id: String,
    wallets: u32,
    target: u64,
    bps: u16,
    create_hash: [u8; 32],
) -> Result<()> {
    require!(
        !id.is_empty() && id.len() <= Thread::MAX_THREAD_ID_LEN,
        PingyError::InvalidThreadId
    );
    let direct = target == 0 && wallets == 0 && bps == 0;
    if !direct {
        require!(
            (MIN_APPROVED_WALLETS_MIN..=MIN_APPROVED_WALLETS_MAX).contains(&wallets),
            PingyError::MinApprovedWalletsOutOfBounds
        );
        require!(
            (SPAWN_TARGET_MIN_LAMPORTS..=SPAWN_TARGET_MAX_LAMPORTS).contains(&target),
            PingyError::SpawnTargetOutOfBounds
        );
        require!(
            (MAX_WALLET_SHARE_BPS_MIN..=MAX_WALLET_SHARE_BPS_MAX).contains(&bps),
            PingyError::MaxWalletShareOutOfBounds
        );
    }
    let t = &mut ctx.accounts.thread;
    t.thread_id = id.clone();
    t.admin_pubkey = ctx.accounts.admin.key();
    t.launch_mode = if direct { DIRECT } else { COMMUNITY };
    t.spawn_state = SpawnState::Open;
    t.spawn_target_lamports = target;
    t.min_approved_wallets = wallets;
    t.max_wallet_share_bps = bps;
    ctx.accounts.escrow.thread_id = id;
    ctx.accounts.receipt.create_hash = create_hash;
    ctx.accounts.fee_vault.initialized = true;
    Ok(())
}

#[derive(Accounts)]
#[instruction(thread_id: String)]
pub struct LaunchPump<'info> {
    #[account(mut, address = thread.admin_pubkey)]
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"thread", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub thread: Box<Account<'info, Thread>>,
    #[account(mut, seeds = [b"escrow", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub escrow: Account<'info, ThreadEscrow>,
    #[account(mut, seeds = [b"pump", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub receipt: Account<'info, PumpReceipt>,
    #[account(mut, seeds = [b"buyer", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub buyer: SystemAccount<'info>,
    #[account(owner = token_2022::ID)]
    pub mint: InterfaceAccount<'info, token_interface::Mint>,
    /// CHECK: When a buy is required we create the canonical ATA by CPI.
    #[account(mut)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Solana's instructions sysvar, verified below and by address.
    #[account(address = instructions::ID)]
    pub ix_sysvar: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"fee_vault"], bump)]
    pub fee_vault: Account<'info, FeeVault>,
    pub token_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

fn ready(t: &Thread) -> Result<()> {
    require!(
        t.spawn_state == SpawnState::Open,
        PingyError::SpawnAlreadyClosed
    );
    if t.launch_mode == DIRECT {
        return Ok(());
    }
    require!(t.launch_mode == COMMUNITY, PingyError::InvalidLaunchMode);
    require!(
        t.total_allocated_lamports == t.spawn_target_lamports,
        PingyError::SpawnTargetNotReached
    );
    require!(
        t.approved_count >= t.min_approved_wallets,
        PingyError::MinApprovedWalletsNotReached
    );
    Ok(())
}

// Require an adjacent, top-level create. No intervening trades or previously
// issued mints. The receipt binds the exact SDK data reviewed at room setup.
fn check_create(ix: &Instruction, mint: Pubkey, admin: Pubkey, digest: &[u8; 32]) -> Result<()> {
    require!(
        ix.program_id == PUMP
            && ix.accounts.len() == 16
            && ix.accounts[0].pubkey == mint
            && ix.accounts[5].pubkey == admin
            && ix.data.starts_with(&CREATE)
            && ix.data.len() >= 63
            && &hashv(&[&ix.data]).to_bytes() == digest,
        PingyError::InvalidPumpCreate
    );
    let tail = &ix.data[ix.data.len() - 43..];
    require!(
        &tail[..32] == admin.as_ref() && tail[32..] == [0; 11],
        PingyError::InvalidPumpCreate
    );
    Ok(())
}

fn buy_instruction(
    accounts: &[AccountInfo],
    mint: Pubkey,
    buyer: Pubkey,
    vault: Pubkey,
    spend: u64,
    minimum: u64,
) -> Result<Instruction> {
    // Pump IDL buy_exact_quote_in_v3, SOL pair only. Pump validates its
    // remaining PDAs and fee recipient. Only the buyer PDA signs this CPI.
    require!(
        minimum > 0
            && accounts.len() == 17
            && accounts[1].key() == mint
            && accounts[2].key() == WSOL
            && accounts[3].key() == token_2022::ID
            && accounts[4].key() == token::ID
            && accounts[8].key() == buyer
            && accounts[9].key() == vault
            && accounts[14].key() == system_program::ID
            && accounts[16].key() == PUMP,
        PingyError::InvalidPumpBuy
    );
    let mut data = BUY.to_vec();
    data.extend_from_slice(&spend.to_le_bytes());
    data.extend_from_slice(&minimum.to_le_bytes());
    data.push(0); // no partial fill
    let metas = accounts
        .iter()
        .enumerate()
        .map(|(i, a)| AccountMeta {
            pubkey: a.key(),
            is_signer: i == 8,
            is_writable: matches!(i, 5..=11 | 13),
        })
        .collect();
    Ok(Instruction {
        program_id: PUMP,
        accounts: metas,
        data,
    })
}

pub fn launch<'info>(
    ctx: Context<'_, '_, '_, 'info, LaunchPump<'info>>,
    id: String,
    minimum: u64,
) -> Result<()> {
    let a = ctx.accounts;
    ready(&a.thread)?;
    require!(
        get_stack_height() == TRANSACTION_LEVEL_STACK_HEIGHT,
        PingyError::InvalidPumpCreate
    );
    let index = load_current_index_checked(&a.ix_sysvar)?;
    require!(index > 0, PingyError::InvalidPumpCreate);
    let create = load_instruction_at_checked(usize::from(index - 1), &a.ix_sysvar)?;
    check_create(&create, a.mint.key(), a.admin.key(), &a.receipt.create_hash)?;
    if a.thread.launch_mode == COMMUNITY {
        let gross = a.thread.total_allocated_lamports;
        let fee = gross * SPAWN_FEE_BPS / BPS_DENOM;
        let spend = gross - fee;
        let ix = buy_instruction(
            ctx.remaining_accounts,
            a.mint.key(),
            a.buyer.key(),
            a.vault.key(),
            spend,
            minimum,
        )?;
        associated_token::create(CpiContext::new(
            a.associated_token_program.to_account_info(),
            associated_token::Create {
                payer: a.admin.to_account_info(),
                associated_token: a.vault.to_account_info(),
                authority: a.buyer.to_account_info(),
                mint: a.mint.to_account_info(),
                system_program: a.system_program.to_account_info(),
                token_program: a.token_program.to_account_info(),
            },
        ))?;
        // Creator pays the new volume account rent separately from the group's buy.
        // Keep a rent-exempt cushion until the CPI finishes, then return the surplus.
        let rent = Rent::get()?;
        let cushion = rent.minimum_balance(137) + rent.minimum_balance(0);
        let before = a.buyer.lamports();
        transfer_from_thread_escrow_to_account(
            &a.escrow.to_account_info(),
            &a.buyer.to_account_info(),
            spend,
        )?;
        // Sync both sides of the program-owned debit in the same CPI.
        // The system transfer still moves only the creator's rent cushion.
        let mut rent_ix = anchor_lang::solana_program::system_instruction::transfer(
            &a.admin.key(),
            &a.buyer.key(),
            cushion,
        );
        rent_ix
            .accounts
            .push(AccountMeta::new(a.escrow.key(), false));
        anchor_lang::solana_program::program::invoke(
            &rent_ix,
            &[
                a.admin.to_account_info(),
                a.buyer.to_account_info(),
                a.escrow.to_account_info(),
                a.system_program.to_account_info(),
            ],
        )?;
        let hash = room_seed_bytes(&id);
        let seeds: &[&[u8]] = &[b"buyer", &hash, &[ctx.bumps.buyer]];
        invoke_signed(&ix, ctx.remaining_accounts, &[seeds])?;
        let surplus = a.buyer.lamports().saturating_sub(before);
        require!(surplus <= cushion, PingyError::InvalidPumpBuy);
        if surplus > 0 {
            system_program::transfer(
                CpiContext::new_with_signer(
                    a.system_program.to_account_info(),
                    system_program::Transfer {
                        from: a.buyer.to_account_info(),
                        to: a.admin.to_account_info(),
                    },
                    &[seeds],
                ),
                surplus,
            )?;
        }
        let vault =
            token_interface::TokenAccount::try_deserialize(&mut &a.vault.try_borrow_data()?[..])?;
        require!(
            vault.amount >= minimum && vault.mint == a.mint.key() && vault.owner == a.buyer.key(),
            PingyError::InvalidPumpBuy
        );
        // Settle the launch fee after the last CPI so that its two
        // accounts are never partially synchronized by a nested call.
        transfer_from_thread_escrow_to_account(
            &a.escrow.to_account_info(),
            &a.fee_vault.to_account_info(),
            fee,
        )?;
        a.receipt.tokens = vault.amount;
        a.thread.total_escrow_lamports = a
            .thread
            .total_escrow_lamports
            .checked_sub(gross)
            .ok_or(PingyError::AccountingUnderflow)?;
    } else {
        require!(
            ctx.remaining_accounts.is_empty() && minimum == 0,
            PingyError::InvalidPumpBuy
        );
    }
    a.receipt.mint = a.mint.key();
    a.receipt.launched_at = Clock::get()?.unix_timestamp;
    a.thread.spawn_state = SpawnState::Closed;
    Ok(())
}

#[derive(Accounts)]
#[instruction(thread_id: String)]
pub struct ClaimPump<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut, seeds = [b"thread", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub thread: Box<Account<'info, Thread>>,
    #[account(mut, seeds = [b"escrow", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub escrow: Account<'info, ThreadEscrow>,
    #[account(mut, seeds = [b"pump", room_seed_bytes(&thread_id).as_ref()], bump)]
    pub receipt: Account<'info, PumpReceipt>,
    #[account(seeds = [b"buyer", room_seed_bytes(&thread_id).as_ref()], bump)]
    /// CHECK: Canonical token authority, signed only for the constrained transfer below.
    pub buyer: UncheckedAccount<'info>,
    #[account(address = receipt.mint, owner = token_2022::ID)]
    pub mint: InterfaceAccount<'info, token_interface::Mint>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = buyer, associated_token::token_program = token_program)]
    pub vault: InterfaceAccount<'info, token_interface::TokenAccount>,
    #[account(mut, close = user, seeds = [b"deposit", room_seed_bytes(&thread_id).as_ref(), user.key().as_ref()], bump)]
    pub deposit: Account<'info, Deposit>,
    #[account(init_if_needed, payer = user, associated_token::mint = mint, associated_token::authority = user, associated_token::token_program = token_program)]
    pub destination: InterfaceAccount<'info, token_interface::TokenAccount>,
    pub token_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

fn share(tokens: u64, allocated: u64, target: u64, claimed: u64, last: bool) -> Result<u64> {
    require!(
        allocated > 0 && allocated <= target,
        PingyError::NothingToClaim
    );
    let remaining = tokens
        .checked_sub(claimed)
        .ok_or(PingyError::AccountingUnderflow)?;
    let amount = if last {
        remaining
    } else {
        (u128::from(tokens) * u128::from(allocated) / u128::from(target)) as u64
    };
    require!(amount <= remaining, PingyError::AccountingUnderflow);
    Ok(amount)
}

pub fn claim(ctx: Context<ClaimPump>, id: String) -> Result<()> {
    let a = ctx.accounts;
    require!(
        a.thread.launch_mode == COMMUNITY && a.thread.spawn_state == SpawnState::Closed,
        PingyError::SpawnNotClosed
    );
    require!(
        a.deposit.user_pubkey == a.user.key() && a.deposit.status == DepositStatus::Approved,
        PingyError::DepositNotApproved
    );
    let count = a
        .receipt
        .claims
        .checked_add(1)
        .ok_or(PingyError::AmountOverflow)?;
    require!(count <= a.thread.approved_count, PingyError::NothingToClaim);
    let amount = share(
        a.receipt.tokens,
        a.deposit.allocated_lamports,
        a.thread.total_allocated_lamports,
        a.receipt.claimed,
        count == a.thread.approved_count,
    )?;
    let hash = room_seed_bytes(&id);
    let seeds: &[&[u8]] = &[b"buyer", &hash, &[ctx.bumps.buyer]];
    token_2022::transfer_checked(
        CpiContext::new_with_signer(
            a.token_program.to_account_info(),
            token_2022::TransferChecked {
                from: a.vault.to_account_info(),
                mint: a.mint.to_account_info(),
                to: a.destination.to_account_info(),
                authority: a.buyer.to_account_info(),
            },
            &[seeds],
        ),
        amount,
        a.mint.decimals,
    )?;
    let refund = a.deposit.refundable_lamports;
    if refund > 0 {
        transfer_from_thread_escrow_to_account(
            &a.escrow.to_account_info(),
            &a.user.to_account_info(),
            refund,
        )?;
        a.thread.total_escrow_lamports = a
            .thread
            .total_escrow_lamports
            .checked_sub(refund)
            .ok_or(PingyError::AccountingUnderflow)?;
    }
    a.receipt.claimed += amount;
    a.receipt.claims = count;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rounding_and_large_balances() {
        let total = 1_000_000_000_000_001;
        let first = share(total, 30_000_000_000, 90_000_000_000, 0, false).unwrap();
        assert_eq!(first, total / 3);
        assert_eq!(
            share(total, 30_000_000_000, 90_000_000_000, 2 * first, true).unwrap(),
            first + 2
        );
        assert!(share(total, 0, 0, 0, false).is_err());
    }
    #[test]
    fn only_ready_open_rooms_launch() {
        let mut t = Thread {
            thread_id: "test".into(),
            admin_pubkey: Pubkey::new_unique(),
            launch_mode: COMMUNITY,
            spawn_state: SpawnState::Open,
            curve_initialized: false,
            min_approved_wallets: 10,
            approved_count: 9,
            pending_count: 3,
            total_allocated_lamports: 99,
            total_escrow_lamports: 400,
            spawn_target_lamports: 100,
            max_wallet_share_bps: 1000,
        };
        assert!(ready(&t).is_err());
        t.approved_count = 10;
        assert!(ready(&t).is_err());
        t.total_allocated_lamports = 100;
        assert!(ready(&t).is_ok());
        t.spawn_state = SpawnState::Closed;
        assert!(ready(&t).is_err());
    }
}
