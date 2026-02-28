use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("So1optionsXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX");

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/// Discriminator (8) + all fields.
pub const OPTIONS_MARKET_SIZE: usize = 8   // discriminator
    + 32  // underlying_mint
    + 8   // strike_price
    + 8   // expiry
    + 1   // option_type
    + 8   // contract_size
    + 1   // settled
    + 32  // collateral_vault
    + 1;  // bump

/// Discriminator (8) + all fields.
pub const OPTION_POSITION_SIZE: usize = 8  // discriminator
    + 32  // owner
    + 32  // market
    + 8   // size
    + 8   // premium_paid
    + 1   // exercised
    + 1;  // bump

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum OptionType {
    Call,
    Put,
}

impl OptionType {
    /// Stable one-byte representation used in PDA seeds.
    pub fn as_seed_byte(self) -> u8 {
        match self {
            OptionType::Call => 0,
            OptionType::Put => 1,
        }
    }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

#[account]
pub struct OptionsMarket {
    /// SPL mint of the underlying asset (e.g., wrapped SOL, BTC, ETH).
    pub underlying_mint: Pubkey,
    /// Strike price expressed in the quote currency's smallest unit.
    pub strike_price: u64,
    /// Unix timestamp after which the option can be exercised/settled.
    pub expiry: i64,
    /// Call or Put.
    pub option_type: OptionType,
    /// Number of underlying tokens per contract.
    pub contract_size: u64,
    /// True once the market has been auto-settled.
    pub settled: bool,
    /// Token account that holds writer collateral.
    pub collateral_vault: Pubkey,
    pub bump: u8,
}

#[account]
pub struct OptionPosition {
    /// Wallet that owns this position.
    pub owner: Pubkey,
    /// The `OptionsMarket` this position belongs to.
    pub market: Pubkey,
    /// Number of contracts held.
    pub size: u64,
    /// Total premium paid (in lamports / token smallest-unit).
    pub premium_paid: u64,
    /// True once the holder has exercised this position.
    pub exercised: bool,
    pub bump: u8,
}

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

#[error_code]
pub enum SolOptionsError {
    #[msg("This market has already been settled")]
    MarketAlreadySettled,
    #[msg("This option position has already been exercised")]
    OptionAlreadyExercised,
    #[msg("The option has not yet expired")]
    NotExpiredYet,
    #[msg("The option has already expired and can no longer be purchased or written")]
    OptionExpired,
    #[msg("The option is not in-the-money at the provided settlement price")]
    NotInTheMoney,
    #[msg("Insufficient funds to complete this operation")]
    InsufficientFunds,
}

// ---------------------------------------------------------------------------
// Program
// ---------------------------------------------------------------------------

#[program]
pub mod soloptions {
    use super::*;

    // -----------------------------------------------------------------------
    // create_market
    // -----------------------------------------------------------------------

    /// Initialise a new option series.
    ///
    /// The PDA is derived from the combination of underlying mint, strike,
    /// expiry, and option type, which guarantees uniqueness across all series.
    pub fn create_market(
        ctx: Context<CreateMarket>,
        strike_price: u64,
        expiry: i64,
        option_type: OptionType,
        contract_size: u64,
    ) -> Result<()> {
        let underlying_mint_key = ctx.accounts.underlying_mint.key();
        let vault_key = ctx.accounts.collateral_vault.key();
        let market_key = ctx.accounts.options_market.key();
        let market = &mut ctx.accounts.options_market;

        market.underlying_mint = underlying_mint_key;
        market.strike_price = strike_price;
        market.expiry = expiry;
        market.option_type = option_type;
        market.contract_size = contract_size;
        market.settled = false;
        market.collateral_vault = vault_key;
        market.bump = ctx.bumps.options_market;

        emit!(MarketCreated {
            market: market_key,
            underlying_mint: underlying_mint_key,
            strike_price,
            expiry,
            option_type,
            contract_size,
        });

        Ok(())
    }

    // -----------------------------------------------------------------------
    // buy_option
    // -----------------------------------------------------------------------

    /// Purchase option contracts by paying a premium.
    ///
    /// `size`          – number of contracts to buy.
    /// `market_price`  – per-contract premium in the underlying token's
    ///                   smallest unit. In production this would come from an
    ///                   on-chain oracle (e.g. Pyth); here it is passed by the
    ///                   caller for simplicity.
    pub fn buy_option(ctx: Context<BuyOption>, size: u64, market_price: u64) -> Result<()> {
        let clock = Clock::get()?;
        let expiry = ctx.accounts.options_market.expiry;
        let settled = ctx.accounts.options_market.settled;
        let market_key = ctx.accounts.options_market.key();

        // Purchasing after expiry is not permitted.
        require!(clock.unix_timestamp < expiry, SolOptionsError::OptionExpired);
        require!(!settled, SolOptionsError::MarketAlreadySettled);

        let total_premium = size
            .checked_mul(market_price)
            .ok_or(SolOptionsError::InsufficientFunds)?;

        // Transfer premium from buyer to collateral vault.
        let cpi_ctx = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.buyer_token_account.to_account_info(),
                to: ctx.accounts.collateral_vault.to_account_info(),
                authority: ctx.accounts.buyer.to_account_info(),
            },
        );
        token::transfer(cpi_ctx, total_premium)?;

        // Record or update the buyer's position.
        let position = &mut ctx.accounts.option_position;
        if position.size == 0 {
            // First purchase – initialise all fields.
            position.owner = ctx.accounts.buyer.key();
            position.market = market_key;
            position.exercised = false;
            position.bump = ctx.bumps.option_position;
        }
        position.size = position
            .size
            .checked_add(size)
            .ok_or(SolOptionsError::InsufficientFunds)?;
        position.premium_paid = position
            .premium_paid
            .checked_add(total_premium)
            .ok_or(SolOptionsError::InsufficientFunds)?;

        emit!(OptionPurchased {
            position: ctx.accounts.option_position.key(),
            buyer: ctx.accounts.buyer.key(),
            market: market_key,
            size,
            total_premium,
        });

        Ok(())
    }

    // -----------------------------------------------------------------------
    // write_option
    // -----------------------------------------------------------------------

    /// Lock collateral and earn the premium paid by buyers.
    ///
    /// For a **call** the writer deposits `contract_size * size` underlying
    /// tokens (they may have to deliver them on exercise).
    /// For a **put** the writer deposits `strike_price * size` quote tokens
    /// (they may have to purchase the underlying at strike on exercise).
    ///
    /// `premium_earned` is the premium the writer receives, transferred from
    /// the buyer's token account in the same instruction for simplicity. In a
    /// full order-book implementation this would be handled via a matching
    /// engine.
    pub fn write_option(
        ctx: Context<WriteOption>,
        size: u64,
        premium_earned: u64,
    ) -> Result<()> {
        let clock = Clock::get()?;

        // Extract fields as owned copies before any mutable borrows.
        let underlying_mint = ctx.accounts.options_market.underlying_mint;
        let strike_price = ctx.accounts.options_market.strike_price;
        let expiry = ctx.accounts.options_market.expiry;
        let option_type = ctx.accounts.options_market.option_type;
        let contract_size = ctx.accounts.options_market.contract_size;
        let settled = ctx.accounts.options_market.settled;
        let bump = ctx.accounts.options_market.bump;

        require!(clock.unix_timestamp < expiry, SolOptionsError::OptionExpired);
        require!(!settled, SolOptionsError::MarketAlreadySettled);

        // Collateral required depends on option type.
        let collateral_required: u64 = match option_type {
            // Call writer locks underlying tokens.
            OptionType::Call => contract_size
                .checked_mul(size)
                .ok_or(SolOptionsError::InsufficientFunds)?,
            // Put writer locks strike * size quote tokens.
            OptionType::Put => strike_price
                .checked_mul(size)
                .ok_or(SolOptionsError::InsufficientFunds)?,
        };

        // Deposit collateral into vault.
        let collateral_cpi = CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.writer_collateral_account.to_account_info(),
                to: ctx.accounts.collateral_vault.to_account_info(),
                authority: ctx.accounts.writer.to_account_info(),
            },
        );
        token::transfer(collateral_cpi, collateral_required)?;

        // Pay the writer their earned premium from the vault.
        // The vault PDA signs via the market seeds.
        let market_key = ctx.accounts.options_market.key();
        let strike_bytes = strike_price.to_le_bytes();
        let expiry_bytes = expiry.to_le_bytes();
        let option_type_byte = option_type.as_seed_byte();
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"market",
            underlying_mint.as_ref(),
            &strike_bytes,
            &expiry_bytes,
            &[option_type_byte],
            &[bump],
        ]];

        let premium_cpi = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.collateral_vault.to_account_info(),
                to: ctx.accounts.writer_token_account.to_account_info(),
                authority: ctx.accounts.options_market.to_account_info(),
            },
            signer_seeds,
        );
        token::transfer(premium_cpi, premium_earned)?;

        // Record writer position.
        let position = &mut ctx.accounts.writer_position;
        if position.size == 0 {
            position.owner = ctx.accounts.writer.key();
            position.market = market_key;
            position.exercised = false;
            position.bump = ctx.bumps.writer_position;
        }
        position.size = position
            .size
            .checked_add(size)
            .ok_or(SolOptionsError::InsufficientFunds)?;
        // premium_paid records net premium received (stored as paid from buyer).
        position.premium_paid = position
            .premium_paid
            .checked_add(premium_earned)
            .ok_or(SolOptionsError::InsufficientFunds)?;

        emit!(OptionWritten {
            position: ctx.accounts.writer_position.key(),
            writer: ctx.accounts.writer.key(),
            market: ctx.accounts.options_market.key(),
            size,
            collateral_required,
            premium_earned,
        });

        Ok(())
    }

    // -----------------------------------------------------------------------
    // exercise
    // -----------------------------------------------------------------------

    /// Exercise an in-the-money option at or after expiry.
    ///
    /// `settlement_price` – current price of the underlying in quote units.
    ///   In production this would be sourced from Pyth; here it is a
    ///   caller-supplied parameter.
    pub fn exercise(ctx: Context<Exercise>, settlement_price: u64) -> Result<()> {
        let clock = Clock::get()?;

        // Extract fields as owned copies before splitting borrows.
        let underlying_mint = ctx.accounts.options_market.underlying_mint;
        let strike_price = ctx.accounts.options_market.strike_price;
        let expiry = ctx.accounts.options_market.expiry;
        let option_type = ctx.accounts.options_market.option_type;
        let contract_size = ctx.accounts.options_market.contract_size;
        let settled = ctx.accounts.options_market.settled;
        let bump = ctx.accounts.options_market.bump;

        require!(!settled, SolOptionsError::MarketAlreadySettled);
        require!(
            !ctx.accounts.option_position.exercised,
            SolOptionsError::OptionAlreadyExercised
        );
        require!(
            clock.unix_timestamp >= expiry,
            SolOptionsError::NotExpiredYet
        );

        // Check ITM status.
        let in_the_money = match option_type {
            OptionType::Call => settlement_price > strike_price,
            OptionType::Put => settlement_price < strike_price,
        };
        require!(in_the_money, SolOptionsError::NotInTheMoney);

        // Payout = intrinsic value per contract * number of contracts.
        // For calls:  (settlement_price - strike) * contract_size * size
        // For puts:   (strike - settlement_price) * contract_size * size
        // Units are in the quote currency's smallest unit.
        let intrinsic_per_contract: u64 = match option_type {
            OptionType::Call => settlement_price
                .checked_sub(strike_price)
                .ok_or(SolOptionsError::NotInTheMoney)?,
            OptionType::Put => strike_price
                .checked_sub(settlement_price)
                .ok_or(SolOptionsError::NotInTheMoney)?,
        };

        let position_size = ctx.accounts.option_position.size;
        let payout = intrinsic_per_contract
            .checked_mul(contract_size)
            .and_then(|v| v.checked_mul(position_size))
            .ok_or(SolOptionsError::InsufficientFunds)?;

        // Transfer payout from collateral vault to option holder.
        let strike_bytes = strike_price.to_le_bytes();
        let expiry_bytes = expiry.to_le_bytes();
        let option_type_byte = option_type.as_seed_byte();
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"market",
            underlying_mint.as_ref(),
            &strike_bytes,
            &expiry_bytes,
            &[option_type_byte],
            &[bump],
        ]];

        let cpi_ctx = CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.collateral_vault.to_account_info(),
                to: ctx.accounts.holder_token_account.to_account_info(),
                authority: ctx.accounts.options_market.to_account_info(),
            },
            signer_seeds,
        );
        token::transfer(cpi_ctx, payout)?;

        ctx.accounts.option_position.exercised = true;

        emit!(OptionExercised {
            position: ctx.accounts.option_position.key(),
            holder: ctx.accounts.holder.key(),
            market: ctx.accounts.options_market.key(),
            settlement_price,
            payout,
        });

        Ok(())
    }

    // -----------------------------------------------------------------------
    // settle
    // -----------------------------------------------------------------------

    /// Auto-settle an expired market.
    ///
    /// This marks the market as settled and returns any remaining collateral
    /// in the vault back to the authority (protocol treasury or writer). In a
    /// full implementation individual writer positions would each reclaim
    /// collateral proportionally; here we do a single sweep for simplicity.
    ///
    /// `settlement_price` – final price used to determine whether options
    ///   expired worthless or in-the-money.
    pub fn settle(ctx: Context<Settle>, settlement_price: u64) -> Result<()> {
        let clock = Clock::get()?;

        // Extract fields as owned copies so we can freely borrow ctx.accounts later.
        let underlying_mint = ctx.accounts.options_market.underlying_mint;
        let strike_price = ctx.accounts.options_market.strike_price;
        let expiry = ctx.accounts.options_market.expiry;
        let option_type = ctx.accounts.options_market.option_type;
        let bump = ctx.accounts.options_market.bump;

        require!(
            clock.unix_timestamp >= expiry,
            SolOptionsError::NotExpiredYet
        );
        require!(
            !ctx.accounts.options_market.settled,
            SolOptionsError::MarketAlreadySettled
        );

        ctx.accounts.options_market.settled = true;

        // Return remaining vault balance to the settlement authority.
        let vault_balance = ctx.accounts.collateral_vault.amount;

        if vault_balance > 0 {
            let strike_bytes = strike_price.to_le_bytes();
            let expiry_bytes = expiry.to_le_bytes();
            let option_type_byte = option_type.as_seed_byte();
            let signer_seeds: &[&[&[u8]]] = &[&[
                b"market",
                underlying_mint.as_ref(),
                &strike_bytes,
                &expiry_bytes,
                &[option_type_byte],
                &[bump],
            ]];

            let cpi_ctx = CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.collateral_vault.to_account_info(),
                    to: ctx.accounts.settlement_destination.to_account_info(),
                    authority: ctx.accounts.options_market.to_account_info(),
                },
                signer_seeds,
            );
            token::transfer(cpi_ctx, vault_balance)?;
        }

        emit!(MarketSettled {
            market: ctx.accounts.options_market.key(),
            settlement_price,
            remaining_collateral_returned: vault_balance,
        });

        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Instruction context structs
// ---------------------------------------------------------------------------

#[derive(Accounts)]
#[instruction(strike_price: u64, expiry: i64, option_type: OptionType, contract_size: u64)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    pub underlying_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = authority,
        space = OPTIONS_MARKET_SIZE,
        seeds = [
            b"market",
            underlying_mint.key().as_ref(),
            &strike_price.to_le_bytes(),
            &expiry.to_le_bytes(),
            &[option_type.as_seed_byte()],
        ],
        bump
    )]
    pub options_market: Account<'info, OptionsMarket>,

    /// Token account owned by the `options_market` PDA that holds collateral.
    #[account(
        init,
        payer = authority,
        token::mint = underlying_mint,
        token::authority = options_market,
        seeds = [b"vault", options_market.key().as_ref()],
        bump
    )]
    pub collateral_vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct BuyOption<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(
        mut,
        constraint = !options_market.settled @ SolOptionsError::MarketAlreadySettled
    )]
    pub options_market: Account<'info, OptionsMarket>,

    /// Vault derived from the market – receives the premium.
    #[account(
        mut,
        address = options_market.collateral_vault
    )]
    pub collateral_vault: Account<'info, TokenAccount>,

    /// Buyer's token account (same mint as the underlying / premium currency).
    #[account(
        mut,
        constraint = buyer_token_account.owner == buyer.key() @ SolOptionsError::InsufficientFunds
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = buyer,
        space = OPTION_POSITION_SIZE,
        seeds = [
            b"position",
            options_market.key().as_ref(),
            buyer.key().as_ref(),
        ],
        bump
    )]
    pub option_position: Account<'info, OptionPosition>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WriteOption<'info> {
    #[account(mut)]
    pub writer: Signer<'info>,

    #[account(
        mut,
        constraint = !options_market.settled @ SolOptionsError::MarketAlreadySettled
    )]
    pub options_market: Account<'info, OptionsMarket>,

    /// Vault that holds writer collateral and premiums.
    #[account(
        mut,
        address = options_market.collateral_vault
    )]
    pub collateral_vault: Account<'info, TokenAccount>,

    /// Token account from which collateral is debited.
    #[account(
        mut,
        constraint = writer_collateral_account.owner == writer.key() @ SolOptionsError::InsufficientFunds
    )]
    pub writer_collateral_account: Account<'info, TokenAccount>,

    /// Token account to which the earned premium is credited.
    #[account(
        mut,
        constraint = writer_token_account.owner == writer.key() @ SolOptionsError::InsufficientFunds
    )]
    pub writer_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = writer,
        space = OPTION_POSITION_SIZE,
        seeds = [
            b"position",
            options_market.key().as_ref(),
            writer.key().as_ref(),
        ],
        bump
    )]
    pub writer_position: Account<'info, OptionPosition>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Exercise<'info> {
    #[account(mut)]
    pub holder: Signer<'info>,

    #[account(
        mut,
        constraint = !options_market.settled @ SolOptionsError::MarketAlreadySettled
    )]
    pub options_market: Account<'info, OptionsMarket>,

    /// Vault – source of payout funds.
    #[account(
        mut,
        address = options_market.collateral_vault
    )]
    pub collateral_vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [
            b"position",
            options_market.key().as_ref(),
            holder.key().as_ref(),
        ],
        bump = option_position.bump,
        constraint = option_position.owner == holder.key() @ SolOptionsError::InsufficientFunds,
        constraint = !option_position.exercised  @ SolOptionsError::OptionAlreadyExercised
    )]
    pub option_position: Account<'info, OptionPosition>,

    /// Token account that receives the payout.
    #[account(
        mut,
        constraint = holder_token_account.owner == holder.key() @ SolOptionsError::InsufficientFunds
    )]
    pub holder_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    /// Authority that triggers settlement (e.g. protocol crank).
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        mut,
        constraint = !options_market.settled @ SolOptionsError::MarketAlreadySettled
    )]
    pub options_market: Account<'info, OptionsMarket>,

    /// Vault to drain remaining collateral from.
    #[account(
        mut,
        address = options_market.collateral_vault
    )]
    pub collateral_vault: Account<'info, TokenAccount>,

    /// Destination for any remaining collateral (treasury / writer).
    #[account(mut)]
    pub settlement_destination: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[event]
pub struct MarketCreated {
    pub market: Pubkey,
    pub underlying_mint: Pubkey,
    pub strike_price: u64,
    pub expiry: i64,
    pub option_type: OptionType,
    pub contract_size: u64,
}

#[event]
pub struct OptionPurchased {
    pub position: Pubkey,
    pub buyer: Pubkey,
    pub market: Pubkey,
    pub size: u64,
    pub total_premium: u64,
}

#[event]
pub struct OptionWritten {
    pub position: Pubkey,
    pub writer: Pubkey,
    pub market: Pubkey,
    pub size: u64,
    pub collateral_required: u64,
    pub premium_earned: u64,
}

#[event]
pub struct OptionExercised {
    pub position: Pubkey,
    pub holder: Pubkey,
    pub market: Pubkey,
    pub settlement_price: u64,
    pub payout: u64,
}

#[event]
pub struct MarketSettled {
    pub market: Pubkey,
    pub settlement_price: u64,
    pub remaining_collateral_returned: u64,
}
