//! LiteSVM-only integration fixture. Never deploy. Tests seed a Token-2022
//! mint and reserves. No pricing, fees, metadata creation or real Pump code.
use solana_program::{
    account_info::AccountInfo, entrypoint, entrypoint::ProgramResult, program::invoke,
    program_error::ProgramError, pubkey::Pubkey, system_instruction,
};

entrypoint!(process);
fn process(_: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    if data.starts_with(&[214, 144, 76, 236, 95, 139, 49, 180]) {
        return Ok(());
    }
    if data.len() != 25
        || !data.starts_with(&[225, 247, 80, 30, 213, 179, 132, 136])
        || accounts.len() != 17
        || !accounts[8].is_signer
    {
        return Err(ProgramError::InvalidInstructionData);
    }
    let spend = u64::from_le_bytes(data[8..16].try_into().unwrap());
    let min = u64::from_le_bytes(data[16..24].try_into().unwrap());
    let output = 123_456_789_123_457;
    invoke(
        &system_instruction::transfer(accounts[8].key, accounts[5].key, spend),
        accounts,
    )?;
    // A deliberate failure after the debit exercises transaction rollback.
    if min > output {
        return Err(ProgramError::InsufficientFunds);
    }
    invoke(
        &spl_token_2022::instruction::transfer_checked(
            accounts[3].key,
            accounts[6].key,
            accounts[1].key,
            accounts[9].key,
            accounts[8].key,
            &[],
            output,
            6,
        )?,
        accounts,
    )
}
