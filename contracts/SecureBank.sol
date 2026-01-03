// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SecureBank
 * @author Audit Project - Reentrancy Attack Demonstration
 * @notice Secure implementation with multiple protection layers
 * @dev Implements 3 security patterns to prevent reentrancy attacks
 * 
 * SECURITY MEASURES IMPLEMENTED:
 * ==============================
 * 
 * 1. CHECKS-EFFECTS-INTERACTIONS PATTERN
 *    - Check: Validate conditions (require statements)
 *    - Effects: Update state variables
 *    - Interactions: External calls (last!)
 * 
 * 2. REENTRANCY GUARD (OpenZeppelin)
 *    - Mutex lock prevents reentrant calls
 *    - Uses nonReentrant modifier
 * 
 * 3. PULL PAYMENT PATTERN (Alternative)
 *    - Instead of pushing funds, let users pull
 *    - Separates accounting from transfers
 */
contract SecureBank is ReentrancyGuard {
    // Mapping of user addresses to their deposited balances
    mapping(address => uint256) public balances;
    
    // For pull payment pattern
    mapping(address => uint256) public pendingWithdrawals;
    
    // Events for logging
    event Deposit(address indexed user, uint256 amount);
    event Withdraw(address indexed user, uint256 amount);
    event WithdrawalQueued(address indexed user, uint256 amount);
    event PendingWithdrawalClaimed(address indexed user, uint256 amount);
    
    /**
     * @notice Deposit ETH into the secure bank
     */
    function deposit() public payable {
        require(msg.value > 0, "Deposit amount must be greater than 0");
        balances[msg.sender] += msg.value;
        emit Deposit(msg.sender, msg.value);
    }
    
    /**
     * @notice Secure withdrawal using Checks-Effects-Interactions + ReentrancyGuard
     * @dev Multiple layers of protection against reentrancy
     * 
     * SECURITY IMPLEMENTATION:
     * 1. nonReentrant modifier - Mutex lock
     * 2. Effects before Interactions - State updated first
     */
    function withdraw() public nonReentrant {
        // CHECK: Validate conditions
        uint256 balance = balances[msg.sender];
        require(balance > 0, "Insufficient balance");
        
        // EFFECT: Update state BEFORE external call
        // =========================================
        // This is the KEY fix! Even if reentry occurs,
        // the balance is already 0, so require() fails
        balances[msg.sender] = 0;
        
        // INTERACTION: External call LAST
        (bool success, ) = msg.sender.call{value: balance}("");
        require(success, "Transfer failed");
        
        emit Withdraw(msg.sender, balance);
    }
    
    /**
     * @notice Alternative: Queue withdrawal using Pull Payment Pattern
     * @dev User first queues, then claims in separate transaction
     */
    function queueWithdrawal() public {
        uint256 balance = balances[msg.sender];
        require(balance > 0, "Insufficient balance");
        
        // Update balances
        balances[msg.sender] = 0;
        pendingWithdrawals[msg.sender] += balance;
        
        emit WithdrawalQueued(msg.sender, balance);
    }
    
    /**
     * @notice Claim pending withdrawal (Pull Payment Pattern)
     * @dev Separate from balance logic, reduces attack surface
     */
    function claimPendingWithdrawal() public nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        require(amount > 0, "No pending withdrawal");
        
        pendingWithdrawals[msg.sender] = 0;
        
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
        
        emit PendingWithdrawalClaimed(msg.sender, amount);
    }
    
    /**
     * @notice Get the total balance held by the contract
     * @return The contract's ETH balance
     */
    function getContractBalance() public view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @notice Get a specific user's deposited balance
     * @param _user The user's address
     * @return The user's balance
     */
    function getUserBalance(address _user) public view returns (uint256) {
        return balances[_user];
    }
    
    /**
     * @notice Get a user's pending withdrawal amount
     * @param _user The user's address
     * @return The pending amount
     */
    function getPendingWithdrawal(address _user) public view returns (uint256) {
        return pendingWithdrawals[_user];
    }
}
