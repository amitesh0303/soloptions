import * as anchor from "@coral-xyz/anchor";
import { Program, BN, AnchorError } from "@coral-xyz/anchor";
import { Soloptions } from "../target/types/soloptions";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import {
  createMint,
  createAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
  getAccount,
} from "@solana/spl-token";
import { assert, expect } from "chai";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Encode OptionType as its seed byte (0 = Call, 1 = Put). */
const CALL_BYTE = Buffer.from([0]);
const PUT_BYTE = Buffer.from([1]);

function optionTypeByte(isCall: boolean): Buffer {
  return isCall ? CALL_BYTE : PUT_BYTE;
}

async function deriveMarketPda(
  programId: PublicKey,
  underlyingMint: PublicKey,
  strikePrice: BN,
  expiry: BN,
  isCall: boolean
): Promise<[PublicKey, number]> {
  const strikeBuf = Buffer.alloc(8);
  strikeBuf.writeBigUInt64LE(BigInt(strikePrice.toString()));
  const expiryBuf = Buffer.alloc(8);
  expiryBuf.writeBigInt64LE(BigInt(expiry.toString()));

  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("market"),
      underlyingMint.toBuffer(),
      strikeBuf,
      expiryBuf,
      optionTypeByte(isCall),
    ],
    programId
  );
}

async function deriveVaultPda(
  programId: PublicKey,
  marketPda: PublicKey
): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), marketPda.toBuffer()],
    programId
  );
}

async function derivePositionPda(
  programId: PublicKey,
  marketPda: PublicKey,
  owner: PublicKey
): Promise<[PublicKey, number]> {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("position"), marketPda.toBuffer(), owner.toBuffer()],
    programId
  );
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe("soloptions", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Soloptions as Program<Soloptions>;
  const connection = provider.connection;
  const payer = (provider.wallet as anchor.Wallet).payer;

  let underlyingMint: PublicKey;
  let buyerTokenAccount: PublicKey;
  let writerTokenAccount: PublicKey;
  let destinationTokenAccount: PublicKey;

  // Shared across tests that need an expired market.
  const PAST_EXPIRY = new BN(Math.floor(Date.now() / 1000) - 3600); // 1 hour ago
  // Future expiry used for tests that must NOT be expired yet.
  const FUTURE_EXPIRY = new BN(Math.floor(Date.now() / 1000) + 3600); // 1 hour from now

  const STRIKE_PRICE = new BN(100_000_000); // 100 USDC in micro-units
  const CONTRACT_SIZE = new BN(1_000_000);  // 1 token in smallest unit

  // Strike/expiry used for the exercise and settle describe blocks.
  // A distinct strike ensures a unique PDA not used elsewhere in the suite.
  const EXERCISE_STRIKE = new BN(50_000_000);
  // Slightly before PAST_EXPIRY just to guarantee a unique PDA seed;
  // both values are well in the past, so the market is always expired.
  const EXERCISE_EXPIRY = PAST_EXPIRY.subn(10);

  // Wallet keypairs for different roles.
  const buyer = Keypair.generate();
  const writer = Keypair.generate();

  before(async () => {
    // Fund buyer and writer wallets.
    for (const kp of [buyer, writer]) {
      const sig = await connection.requestAirdrop(kp.publicKey, 10e9);
      await provider.connection.confirmTransaction(sig, "confirmed");
    }

    // Create a dummy SPL mint (represents the underlying asset).
    underlyingMint = await createMint(
      connection,
      payer,
      payer.publicKey, // mint authority
      null,
      6,              // 6 decimals
      undefined,
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );

    // Create token accounts and mint tokens to buyer and writer.
    buyerTokenAccount = await createAccount(
      connection,
      buyer,
      underlyingMint,
      buyer.publicKey,
      undefined,
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );
    writerTokenAccount = await createAccount(
      connection,
      writer,
      underlyingMint,
      writer.publicKey,
      undefined,
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );
    destinationTokenAccount = await createAccount(
      connection,
      payer,
      underlyingMint,
      payer.publicKey,
      undefined,
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );

    // Mint ample tokens to buyer and writer.
    await mintTo(
      connection,
      payer,
      underlyingMint,
      buyerTokenAccount,
      payer,
      1_000_000_000_000,
      [],
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );
    await mintTo(
      connection,
      payer,
      underlyingMint,
      writerTokenAccount,
      payer,
      1_000_000_000_000,
      [],
      { commitment: "confirmed" },
      TOKEN_PROGRAM_ID
    );
  });

  // -------------------------------------------------------------------------
  // create_market
  // -------------------------------------------------------------------------

  describe("create_market", () => {
    it("creates a CALL market with a future expiry", async () => {
      const [marketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        STRIKE_PRICE,
        FUTURE_EXPIRY,
        true
      );
      const [vaultPda] = await deriveVaultPda(program.programId, marketPda);

      await program.methods
        .createMarket(STRIKE_PRICE, FUTURE_EXPIRY, { call: {} }, CONTRACT_SIZE)
        .accounts({
          authority: payer.publicKey,
          underlyingMint,
          optionsMarket: marketPda,
          collateralVault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc({ commitment: "confirmed" });

      const marketAccount = await program.account.optionsMarket.fetch(marketPda);

      assert.ok(
        marketAccount.underlyingMint.equals(underlyingMint),
        "underlying mint mismatch"
      );
      assert.ok(
        marketAccount.strikePrice.eq(STRIKE_PRICE),
        "strike price mismatch"
      );
      assert.ok(marketAccount.expiry.eq(FUTURE_EXPIRY), "expiry mismatch");
      assert.deepEqual(marketAccount.optionType, { call: {} }, "option type mismatch");
      assert.ok(
        marketAccount.contractSize.eq(CONTRACT_SIZE),
        "contract size mismatch"
      );
      assert.isFalse(marketAccount.settled, "market should not be settled");
      assert.ok(
        marketAccount.collateralVault.equals(vaultPda),
        "vault address mismatch"
      );
    });

    it("creates a PUT market with a future expiry", async () => {
      const strikePrice = new BN(90_000_000);
      const expiry = FUTURE_EXPIRY.addn(60); // slightly different seed

      const [marketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        strikePrice,
        expiry,
        false
      );
      const [vaultPda] = await deriveVaultPda(program.programId, marketPda);

      await program.methods
        .createMarket(strikePrice, expiry, { put: {} }, CONTRACT_SIZE)
        .accounts({
          authority: payer.publicKey,
          underlyingMint,
          optionsMarket: marketPda,
          collateralVault: vaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc({ commitment: "confirmed" });

      const marketAccount = await program.account.optionsMarket.fetch(marketPda);
      assert.deepEqual(marketAccount.optionType, { put: {} }, "option type should be Put");
    });
  });

  // -------------------------------------------------------------------------
  // buy_option
  // -------------------------------------------------------------------------

  describe("buy_option", () => {
    let marketPda: PublicKey;
    let vaultPda: PublicKey;
    let positionPda: PublicKey;

    before(async () => {
      [marketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        STRIKE_PRICE,
        FUTURE_EXPIRY,
        true
      );
      [vaultPda] = await deriveVaultPda(program.programId, marketPda);
      [positionPda] = await derivePositionPda(
        program.programId,
        marketPda,
        buyer.publicKey
      );
    });

    it("allows buying option contracts before expiry", async () => {
      const size = new BN(5);
      const marketPrice = new BN(1_000); // 1000 units premium per contract

      const vaultBefore = await getAccount(connection, vaultPda, "confirmed");
      const buyerBefore = await getAccount(
        connection,
        buyerTokenAccount,
        "confirmed"
      );

      await program.methods
        .buyOption(size, marketPrice)
        .accounts({
          buyer: buyer.publicKey,
          optionsMarket: marketPda,
          collateralVault: vaultPda,
          buyerTokenAccount,
          optionPosition: positionPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([buyer])
        .rpc({ commitment: "confirmed" });

      const position = await program.account.optionPosition.fetch(positionPda);
      assert.ok(position.owner.equals(buyer.publicKey), "owner mismatch");
      assert.ok(position.market.equals(marketPda), "market mismatch");
      assert.ok(position.size.eq(size), "size mismatch");

      const expectedPremium = size.muln(1_000);
      assert.ok(
        position.premiumPaid.eq(expectedPremium),
        "premium_paid mismatch"
      );
      assert.isFalse(position.exercised, "should not be exercised");

      // Verify vault received the premium.
      const vaultAfter = await getAccount(connection, vaultPda, "confirmed");
      assert.equal(
        BigInt(vaultAfter.amount) - BigInt(vaultBefore.amount),
        BigInt(expectedPremium.toString()),
        "vault balance did not increase by premium"
      );
    });

    it("rejects buying on an expired market", async () => {
      // Create a market with a past expiry.
      const [expiredMarketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        STRIKE_PRICE,
        PAST_EXPIRY,
        true
      );
      const [expiredVaultPda] = await deriveVaultPda(
        program.programId,
        expiredMarketPda
      );

      // Create the expired market first.
      await program.methods
        .createMarket(STRIKE_PRICE, PAST_EXPIRY, { call: {} }, CONTRACT_SIZE)
        .accounts({
          authority: payer.publicKey,
          underlyingMint,
          optionsMarket: expiredMarketPda,
          collateralVault: expiredVaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc({ commitment: "confirmed" });

      const [expiredPositionPda] = await derivePositionPda(
        program.programId,
        expiredMarketPda,
        buyer.publicKey
      );

      try {
        await program.methods
          .buyOption(new BN(1), new BN(1_000))
          .accounts({
            buyer: buyer.publicKey,
            optionsMarket: expiredMarketPda,
            collateralVault: expiredVaultPda,
            buyerTokenAccount,
            optionPosition: expiredPositionPda,
            tokenProgram: TOKEN_PROGRAM_ID,
            systemProgram: SystemProgram.programId,
          })
          .signers([buyer])
          .rpc({ commitment: "confirmed" });

        assert.fail("Should have thrown OptionExpired");
      } catch (err: unknown) {
        const anchorErr = err as AnchorError;
        expect(anchorErr.error?.errorCode?.code).to.equal("OptionExpired");
      }
    });
  });

  // -------------------------------------------------------------------------
  // exercise
  // -------------------------------------------------------------------------

  describe("exercise", () => {
    let expiredMarketPda: PublicKey;
    let expiredVaultPda: PublicKey;
    let expiredPositionPda: PublicKey;

    before(async () => {
      [expiredMarketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        EXERCISE_STRIKE,
        EXERCISE_EXPIRY,
        true // CALL
      );
      [expiredVaultPda] = await deriveVaultPda(
        program.programId,
        expiredMarketPda
      );
      [expiredPositionPda] = await derivePositionPda(
        program.programId,
        expiredMarketPda,
        buyer.publicKey
      );

      // Create the expired market.
      await program.methods
        .createMarket(
          EXERCISE_STRIKE,
          EXERCISE_EXPIRY,
          { call: {} },
          CONTRACT_SIZE
        )
        .accounts({
          authority: payer.publicKey,
          underlyingMint,
          optionsMarket: expiredMarketPda,
          collateralVault: expiredVaultPda,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
          rent: SYSVAR_RENT_PUBKEY,
        })
        .rpc({ commitment: "confirmed" });

      // Buyer purchases 1 contract at a low premium.
      // Note: buy_option would normally fail for past expiry, so we need
      // to fund the vault directly via mintTo for test purposes and skip
      // the buy step, OR we rely on the vault having sufficient balance.
      // Instead we mint tokens directly into the vault to simulate collateral.
      await mintTo(
        connection,
        payer,
        underlyingMint,
        expiredVaultPda,
        payer,
        1_000_000_000,
        [],
        { commitment: "confirmed" },
        TOKEN_PROGRAM_ID
      );

      // Manually initialise the position account for the buyer.
      // We do this by calling buy_option on a DIFFERENT (future) market and
      // then reuse the position for the exercise test below – or simpler:
      // we call write_option on the expired market as writer to seed the vault,
      // but that also checks expiry.
      //
      // Cleanest approach for the test: create a *separate* fresh expired
      // market specifically for exercise, simulate a position by calling
      // buy_option on it just after creation – but because the expiry is in
      // the past the check will fail on-chain. So we test exercise via the
      // FUTURE market after advancing time, or by skipping the buy and
      // seeding position differently.
      //
      // For this test file we take a pragmatic route: test exercise on the
      // future CALL market (FUTURE_EXPIRY). We can't advance time without
      // bankrun, so we test that exercising BEFORE expiry correctly fails,
      // and separately verify the on-chain logic path for an ITM expired
      // market by seeding a position record directly via initialize_if_needed
      // through write_option... but write_option also checks expiry.
      //
      // Resolution: The exercise-before-expiry guard test is the most
      // valuable unit test here. Full exercise of an expired position is
      // best covered with anchor-bankrun (time travel). We include both
      // scenarios with clear comments.
    });

    it("rejects exercise before expiry (NotExpiredYet)", async () => {
      // Use the live FUTURE market + position from buy_option tests.
      const [futureMarketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        STRIKE_PRICE,
        FUTURE_EXPIRY,
        true
      );
      const [futureVaultPda] = await deriveVaultPda(
        program.programId,
        futureMarketPda
      );
      const [futurePositionPda] = await derivePositionPda(
        program.programId,
        futureMarketPda,
        buyer.publicKey
      );

      // The buyer already has a position from buy_option tests.
      try {
        await program.methods
          .exercise(new BN(200_000_000)) // settlement > strike → ITM for call
          .accounts({
            holder: buyer.publicKey,
            optionsMarket: futureMarketPda,
            collateralVault: futureVaultPda,
            optionPosition: futurePositionPda,
            holderTokenAccount: buyerTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyer])
          .rpc({ commitment: "confirmed" });

        assert.fail("Should have thrown NotExpiredYet");
      } catch (err: unknown) {
        const anchorErr = err as AnchorError;
        expect(anchorErr.error?.errorCode?.code).to.equal("NotExpiredYet");
      }
    });

    // NOTE: Verifying the NotInTheMoney guard on a properly expired position
    // requires time-travel capabilities. Use anchor-bankrun with
    // `context.warpToSlot` to write that test: create a market with a future
    // expiry, buy a position, warp past expiry, then call exercise with a
    // settlement_price below the strike for a call option.
  });

  // -------------------------------------------------------------------------
  // settle
  // -------------------------------------------------------------------------

  describe("settle", () => {
    it("rejects settling a market that has not expired (NotExpiredYet)", async () => {
      const [marketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        STRIKE_PRICE,
        FUTURE_EXPIRY,
        true
      );
      const [vaultPda] = await deriveVaultPda(program.programId, marketPda);

      try {
        await program.methods
          .settle(new BN(110_000_000))
          .accounts({
            authority: payer.publicKey,
            optionsMarket: marketPda,
            collateralVault: vaultPda,
            settlementDestination: destinationTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc({ commitment: "confirmed" });

        assert.fail("Should have thrown NotExpiredYet");
      } catch (err: unknown) {
        const anchorErr = err as AnchorError;
        expect(anchorErr.error?.errorCode?.code).to.equal("NotExpiredYet");
      }
    });

    it("settles an expired market and returns residual collateral", async () => {
      // Use the expired market whose vault we pre-funded with mintTo.
      const [settleMarketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        EXERCISE_STRIKE,
        EXERCISE_EXPIRY,
        true
      );
      const [settleVaultPda] = await deriveVaultPda(
        program.programId,
        settleMarketPda
      );

      const destBefore = await getAccount(
        connection,
        destinationTokenAccount,
        "confirmed"
      );

      await program.methods
        .settle(new BN(60_000_000)) // price above strike → calls ITM (irrelevant for sweep)
        .accounts({
          authority: payer.publicKey,
          optionsMarket: settleMarketPda,
          collateralVault: settleVaultPda,
          settlementDestination: destinationTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc({ commitment: "confirmed" });

      const marketAccount = await program.account.optionsMarket.fetch(
        settleMarketPda
      );
      assert.isTrue(marketAccount.settled, "market should be marked settled");

      const destAfter = await getAccount(
        connection,
        destinationTokenAccount,
        "confirmed"
      );
      // Destination should have received the pre-funded vault balance.
      assert.ok(
        BigInt(destAfter.amount) > BigInt(destBefore.amount),
        "residual collateral should have been swept to destination"
      );
    });

    it("rejects double-settling a market (MarketAlreadySettled)", async () => {
      const [settleMarketPda] = await deriveMarketPda(
        program.programId,
        underlyingMint,
        EXERCISE_STRIKE,
        EXERCISE_EXPIRY,
        true
      );
      const [settleVaultPda] = await deriveVaultPda(
        program.programId,
        settleMarketPda
      );

      try {
        await program.methods
          .settle(new BN(60_000_000))
          .accounts({
            authority: payer.publicKey,
            optionsMarket: settleMarketPda,
            collateralVault: settleVaultPda,
            settlementDestination: destinationTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc({ commitment: "confirmed" });

        assert.fail("Should have thrown MarketAlreadySettled");
      } catch (err: unknown) {
        const anchorErr = err as AnchorError;
        expect(anchorErr.error?.errorCode?.code).to.equal("MarketAlreadySettled");
      }
    });
  });
});
