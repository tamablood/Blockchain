// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title VulnerableBank
 * @author Audit Project - Reentrancy Attack Demonstration
 * @notice This contract is INTENTIONALLY VULNERABLE to reentrancy attacks
 * @dev DO NOT USE IN PRODUCTION - Educational purposes only
 * 
 * VULNERABILITY ANALYSIS:
 * -----------------------
 * The withdraw() function contains a classic reentrancy vulnerability.
 * It sends ETH to the caller BEFORE updating the internal balance state.
 * 
 * Attack Vector:
 * 1. Attacker deposits some ETH
 * 2. Attacker calls withdraw()
 * 3. Contract sends ETH to attacker
 * 4. Attacker's receive() function is triggered
 * 5. Attacker re-enters withdraw() before balance is set to 0
 * 6. Steps 3-5 repeat until contract is drained
 */
contract VulnerableBank {
    // Mapping of user addresses to their deposited balances
    mapping(address => uint256) public balances;
    
    // Events for logging deposits and withdrawals
    event Deposit(address indexed user, uint256 amount);
    event Withdraw(address indexed user, uint256 amount);
    
    /**
     * @notice Deposit ETH into the bank
     * @dev Safe function - no vulnerabilities here
     */
    function deposit() public payable {
        require(msg.value > 0, "Deposit amount must be greater than 0");
        balances[msg.sender] += msg.value;
        emit Deposit(msg.sender, msg.value);
    }
    
    /**
     * @notice Withdraw all deposited ETH
     * @dev VULNERABLE: External call before state update allows reentrancy
     * 
     * SECURITY FLAW:
     * The call to msg.sender happens BEFORE balances[msg.sender] = 0
     * This allows a malicious contract to call withdraw() again
     * before the balance is set to zero.
     */
    function withdraw() public {
        uint256 balance = balances[msg.sender];
        require(balance > 0, "Insufficient balance");
        
        // VULNERABILITY: External call BEFORE state change
        // ================================================
        // This is the vulnerable pattern:
        // 1. Check (require balance > 0) ✓
        // 2. Interaction (send ETH) ✗ WRONG ORDER
        // 3. Effect (update balance) ✗ WRONG ORDER
        // 
        // Correct pattern should be: Check-Effects-Interactions
        (bool success, ) = msg.sender.call{value: balance}("");
        require(success, "Transfer failed");
        
        // STATE UPDATE HAPPENS TOO LATE!
        // The attacker has already re-entered and withdrawn again
        balances[msg.sender] = 0;
        
        emit Withdraw(msg.sender, balance);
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
}
