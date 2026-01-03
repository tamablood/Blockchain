import { expect } from "chai";
import { ethers } from "hardhat";
import { VulnerableBank, Attacker, SecureBank } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

/**
 * REENTRANCY ATTACK - TEST SUITE
 * ==============================
 * 
 * This test file demonstrates:
 * 1. A successful reentrancy attack on VulnerableBank
 * 2. The same attack BLOCKED by SecureBank
 * 3. Normal operations work correctly on SecureBank
 * 
 * Run with: npx hardhat test
 */
describe("Reentrancy Attack Audit", function () {
    let vulnerableBank: VulnerableBank;
    let secureBank: SecureBank;
    let attacker: Attacker;
    let owner: HardhatEthersSigner;
    let victim1: HardhatEthersSigner;
    let victim2: HardhatEthersSigner;
    let attackerSigner: HardhatEthersSigner;

    // Constants for test amounts
    const VICTIM_DEPOSIT = ethers.parseEther("5");
    const ATTACKER_DEPOSIT = ethers.parseEther("1");

    beforeEach(async function () {
        [owner, victim1, victim2, attackerSigner] = await ethers.getSigners();
    });

    // ============================================================
    // SECTION 1: VULNERABLE CONTRACT - ATTACK DEMONSTRATION
    // ============================================================
    describe("1. VulnerableBank - Reentrancy Attack SUCCESS", function () {
        beforeEach(async function () {
            // Deploy vulnerable bank
            const VulnerableBankFactory = await ethers.getContractFactory("VulnerableBank");
            vulnerableBank = await VulnerableBankFactory.deploy();
            await vulnerableBank.waitForDeployment();

            // Deploy attacker contract
            const AttackerFactory = await ethers.getContractFactory("Attacker");
            attacker = await AttackerFactory.connect(attackerSigner).deploy(
                await vulnerableBank.getAddress()
            );
            await attacker.waitForDeployment();

            // Victims deposit funds into vulnerable bank
            await vulnerableBank.connect(victim1).deposit({ value: VICTIM_DEPOSIT });
            await vulnerableBank.connect(victim2).deposit({ value: VICTIM_DEPOSIT });
        });

        it("Should show initial state before attack", async function () {
            const bankBalance = await vulnerableBank.getContractBalance();
            console.log("\n========================================");
            console.log("        VULNERABLE BANK - INITIAL STATE");
            console.log("========================================");
            console.log(`Bank Total Balance: ${ethers.formatEther(bankBalance)} ETH`);
            console.log(`Victim1 Deposit:    ${ethers.formatEther(VICTIM_DEPOSIT)} ETH`);
            console.log(`Victim2 Deposit:    ${ethers.formatEther(VICTIM_DEPOSIT)} ETH`);
            console.log("========================================\n");

            expect(bankBalance).to.equal(VICTIM_DEPOSIT * 2n);
        });

        it("Should successfully drain bank via reentrancy attack", async function () {
            const bankBalanceBefore = await vulnerableBank.getContractBalance();
            const attackerBalanceBefore = await attacker.getStolenBalance();

            console.log("\n╔══════════════════════════════════════════════════════╗");
            console.log("║         EXECUTING REENTRANCY ATTACK                  ║");
            console.log("╚══════════════════════════════════════════════════════╝");
            console.log(`\n[BEFORE ATTACK]`);
            console.log(`  Bank Balance:     ${ethers.formatEther(bankBalanceBefore)} ETH`);
            console.log(`  Attacker Balance: ${ethers.formatEther(attackerBalanceBefore)} ETH`);

            // Execute the attack with 1 ETH
            console.log(`\n[ATTACK] Deploying with ${ethers.formatEther(ATTACKER_DEPOSIT)} ETH...`);
            await attacker.connect(attackerSigner).attack({ value: ATTACKER_DEPOSIT });

            const bankBalanceAfter = await vulnerableBank.getContractBalance();
            const attackerBalanceAfter = await attacker.getStolenBalance();
            const attackCount = await attacker.attackCount();

            console.log(`\n[AFTER ATTACK]`);
            console.log(`  Bank Balance:     ${ethers.formatEther(bankBalanceAfter)} ETH`);
            console.log(`  Attacker Balance: ${ethers.formatEther(attackerBalanceAfter)} ETH`);
            console.log(`  Reentry Count:    ${attackCount} recursive calls`);
            console.log(`\n[RESULT] ATTACK SUCCESSFUL!`);
            console.log(`  Stolen Amount:    ${ethers.formatEther(attackerBalanceAfter)} ETH`);
            console.log(`  Investment:       ${ethers.formatEther(ATTACKER_DEPOSIT)} ETH`);
            console.log(`  Profit:           ${ethers.formatEther(attackerBalanceAfter - ATTACKER_DEPOSIT)} ETH`);
            console.log("════════════════════════════════════════════════════════\n");

            // Verify the attack succeeded
            expect(bankBalanceAfter).to.equal(0n);
            expect(attackerBalanceAfter).to.be.greaterThan(ATTACKER_DEPOSIT);
        });
    });

    // ============================================================
    // SECTION 2: SECURE CONTRACT - ATTACK BLOCKED
    // ============================================================
    describe("2. SecureBank - Reentrancy Attack BLOCKED", function () {
        let secureAttacker: Attacker;

        beforeEach(async function () {
            // Deploy secure bank
            const SecureBankFactory = await ethers.getContractFactory("SecureBank");
            secureBank = await SecureBankFactory.deploy();
            await secureBank.waitForDeployment();

            // Deploy attacker targeting secure bank
            const AttackerFactory = await ethers.getContractFactory("Attacker");
            // Note: Attacker imports VulnerableBank, but interface is compatible
            secureAttacker = await AttackerFactory.connect(attackerSigner).deploy(
                await secureBank.getAddress()
            );
            await secureAttacker.waitForDeployment();

            // Victims deposit funds into secure bank
            await secureBank.connect(victim1).deposit({ value: VICTIM_DEPOSIT });
            await secureBank.connect(victim2).deposit({ value: VICTIM_DEPOSIT });
        });

        it("Should block reentrancy attack with ReentrancyGuard", async function () {
            const bankBalanceBefore = await secureBank.getContractBalance();

            console.log("\n╔══════════════════════════════════════════════════════╗");
            console.log("║      ATTEMPTING ATTACK ON SECURE BANK                ║");
            console.log("╚══════════════════════════════════════════════════════╝");
            console.log(`\n[BEFORE ATTACK]`);
            console.log(`  Bank Balance:     ${ethers.formatEther(bankBalanceBefore)} ETH`);

            // Attack should fail
            console.log(`\n[ATTACK] Attempting reentrancy with ${ethers.formatEther(ATTACKER_DEPOSIT)} ETH...`);

            // The attack will revert because SecureBank uses nonReentrant modifier
            await expect(
                secureAttacker.connect(attackerSigner).attack({ value: ATTACKER_DEPOSIT })
            ).to.be.reverted;

            const bankBalanceAfter = await secureBank.getContractBalance();

            console.log(`\n[RESULT] ATTACK BLOCKED! ✓`);
            console.log(`  Bank Balance After: ${ethers.formatEther(bankBalanceAfter)} ETH`);
            console.log(`  All funds are SAFE!`);
            console.log("════════════════════════════════════════════════════════\n");

            // Bank should still have the victim deposits
            expect(bankBalanceAfter).to.equal(VICTIM_DEPOSIT * 2n);
        });
    });

    // ============================================================
    // SECTION 3: SECURE CONTRACT - NORMAL OPERATIONS
    // ============================================================
    describe("3. SecureBank - Normal Operations Work Correctly", function () {
        beforeEach(async function () {
            const SecureBankFactory = await ethers.getContractFactory("SecureBank");
            secureBank = await SecureBankFactory.deploy();
            await secureBank.waitForDeployment();
        });

        it("Should allow normal deposits and withdrawals", async function () {
            console.log("\n╔══════════════════════════════════════════════════════╗");
            console.log("║        SECURE BANK - NORMAL OPERATIONS               ║");
            console.log("╚══════════════════════════════════════════════════════╝");

            // User deposits
            await secureBank.connect(victim1).deposit({ value: VICTIM_DEPOSIT });
            console.log(`\n[DEPOSIT] User deposited ${ethers.formatEther(VICTIM_DEPOSIT)} ETH`);

            const balanceBefore = await ethers.provider.getBalance(victim1.address);

            // User withdraws normally
            await secureBank.connect(victim1).withdraw();
            console.log(`[WITHDRAW] User withdrew their funds successfully`);

            const balanceAfter = await ethers.provider.getBalance(victim1.address);
            const bankBalance = await secureBank.getContractBalance();

            console.log(`\n[RESULT] Normal withdrawal completed ✓`);
            console.log(`  Bank Balance:   ${ethers.formatEther(bankBalance)} ETH`);
            console.log(`  User received their funds back`);
            console.log("════════════════════════════════════════════════════════\n");

            expect(bankBalance).to.equal(0n);
            expect(balanceAfter).to.be.greaterThan(balanceBefore);
        });

        it("Should support pull payment pattern", async function () {
            console.log("\n╔══════════════════════════════════════════════════════╗");
            console.log("║        PULL PAYMENT PATTERN DEMONSTRATION            ║");
            console.log("╚══════════════════════════════════════════════════════╝");

            // User deposits
            await secureBank.connect(victim1).deposit({ value: VICTIM_DEPOSIT });
            console.log(`\n[DEPOSIT] User deposited ${ethers.formatEther(VICTIM_DEPOSIT)} ETH`);

            // Queue withdrawal
            await secureBank.connect(victim1).queueWithdrawal();
            const pending = await secureBank.getPendingWithdrawal(victim1.address);
            console.log(`[QUEUE] Withdrawal queued: ${ethers.formatEther(pending)} ETH`);

            // Claim in separate transaction
            await secureBank.connect(victim1).claimPendingWithdrawal();
            console.log(`[CLAIM] Funds claimed successfully`);

            const finalPending = await secureBank.getPendingWithdrawal(victim1.address);
            console.log(`\n[RESULT] Pull payment completed ✓`);
            console.log(`  Pending Balance: ${ethers.formatEther(finalPending)} ETH`);
            console.log("════════════════════════════════════════════════════════\n");

            expect(finalPending).to.equal(0n);
        });
    });
});
