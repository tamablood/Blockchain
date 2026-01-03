# 🔐 Reentrancy Attack - Smart Contract Security Audit

> **Un projet d'audit de sécurité des smart contracts démontrant la vulnérabilité de réentrance, son exploitation, et les techniques de mitigation.**

---

## 📋 Table des Matières

1. [Vue d'Ensemble](#vue-densemble)
2. [Installation](#installation)
3. [Structure du Projet](#structure-du-projet)
4. [La Vulnérabilité de Réentrance](#la-vulnérabilité-de-réentrance)
5. [Les Contrats](#les-contrats)
6. [Exécution des Tests](#exécution-des-tests)
7. [Analyse Statique avec Slither](#analyse-statique-avec-slither)
8. [Mesures de Sécurité](#mesures-de-sécurité)

---

## Vue d'Ensemble

Ce projet démontre l'une des vulnérabilités les plus célèbres en Ethereum : **l'attaque de réentrance** (Reentrancy Attack). Cette vulnérabilité a été exploitée lors du célèbre hack du DAO en 2016, résultant en une perte de ~60 millions de dollars.

### Objectifs du Projet

- ✅ Comprendre le mécanisme de l'attaque de réentrance
- ✅ Créer un contrat vulnérable pour démonstration
- ✅ Développer un contrat d'attaque fonctionnel
- ✅ Implémenter une version sécurisée avec multiples protections
- ✅ Valider via tests automatisés et analyse statique (Slither)

---

## Installation

### Prérequis

- Node.js v18+ 
- npm ou yarn
- Python 3.8+ (pour Slither)

### Installation du Projet

```bash
# Cloner/télécharger le projet
cd blockchain

# Installer les dépendances
npm install

# Compiler les contrats
npx hardhat compile
```

### Installation de Slither (Audit Statique)

```bash
pip install slither-analyzer
```

---

## Structure du Projet

```
blockchain/
├── contracts/
│   ├── VulnerableBank.sol    # Contrat vulnérable
│   ├── Attacker.sol          # Contrat d'attaque
│   └── SecureBank.sol        # Contrat sécurisé
├── test/
│   └── ReentrancyAttack.test.ts  # Suite de tests
├── hardhat.config.ts         # Configuration Hardhat
├── package.json
└── README.md
```

---

## La Vulnérabilité de Réentrance

### Qu'est-ce que la Réentrance?

La réentrance survient lorsqu'un contrat effectue un appel externe **avant** de mettre à jour son état interne. Un attaquant peut exploiter cette faille en rappelant la fonction vulnérable de manière récursive.

### Schéma de l'Attaque

```
┌─────────────────┐          ┌──────────────────┐
│   Attaquant     │          │  VulnerableBank  │
└────────┬────────┘          └────────┬─────────┘
         │                            │
    1.   │────── deposit(1 ETH) ─────►│
         │                            │
    2.   │────── withdraw() ─────────►│
         │                            │
    3.   │◄─────── 1 ETH ────────────│ (balance pas encore = 0)
         │                            │
    4.   │────── withdraw() ─────────►│ (réentrance via receive())
         │                            │
    5.   │◄─────── 1 ETH ────────────│ (balance TOUJOURS pas = 0!)
         │                            │
         │      ... répétition ...    │
         │                            │
    N.   │  Banque vidée complètement │
         ▼                            ▼
```

---

## Les Contrats

### 1. VulnerableBank.sol (Vulnérable)

```solidity
// PATTERN VULNÉRABLE: Interaction avant Effet
function withdraw() public {
    uint256 balance = balances[msg.sender];
    require(balance > 0);
    
    // ❌ ERREUR: Appel externe AVANT mise à jour
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success);
    
    // ❌ Trop tard! L'attaquant a déjà réentré
    balances[msg.sender] = 0;
}
```

### 2. Attacker.sol (Exploitant)

```solidity
// Fonction receive() - Cœur de l'attaque
receive() external payable {
    if (address(vulnerableBank).balance >= msg.value) {
        vulnerableBank.withdraw(); // Réentrance!
    }
}
```

### 3. SecureBank.sol (Sécurisé)

**3 couches de protection:**

```solidity
// ✅ Pattern Checks-Effects-Interactions + ReentrancyGuard
function withdraw() public nonReentrant {
    uint256 balance = balances[msg.sender];  // CHECK
    require(balance > 0);
    
    balances[msg.sender] = 0;                // EFFECT (avant!)
    
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success);                        // INTERACTION (après!)
}
```

---

## Exécution des Tests

```bash
# Exécuter tous les tests
npx hardhat test
```

### Résultats Attendus

```
Reentrancy Attack Audit
  1. VulnerableBank - Reentrancy Attack SUCCESS
    ✓ Should show initial state before attack
    ✓ Should successfully drain bank via reentrancy attack
    
  2. SecureBank - Reentrancy Attack BLOCKED
    ✓ Should block reentrancy attack with ReentrancyGuard
    
  3. SecureBank - Normal Operations Work Correctly
    ✓ Should allow normal deposits and withdrawals
    ✓ Should support pull payment pattern

5 passing
```

---

## Analyse Statique avec Slither

### Exécuter l'Audit

```bash
# Audit d'un contrat spécifique
slither contracts/VulnerableBank.sol

# Audit complet avec Hardhat
slither . --hardhat-ignore-compile
```

### Résultats de Slither

**VulnerableBank.sol - VULNÉRABILITÉ DÉTECTÉE:**

```
INFO:Detectors:
Reentrancy in VulnerableBank.withdraw() (contracts/VulnerableBank.sol#50-70):
    External calls:
    - (success,None) = msg.sender.call{value: balance}() (line 62)
    
    State variables written after the call(s):
    - balances[msg.sender] = 0 (line 67)
```

**Interprétation:** Slither a automatiquement détecté que:
1. Un appel externe est fait à la ligne 62
2. L'état est modifié APRÈS cet appel (ligne 67)
3. C'est le pattern exact d'une vulnérabilité de réentrance!

**SecureBank.sol:** ✅ Aucune vulnérabilité critique détectée

---

## Mesures de Sécurité

### 1. Pattern Checks-Effects-Interactions (CEI)

Ordre obligatoire:
1. **Checks** - Valider les conditions
2. **Effects** - Modifier l'état
3. **Interactions** - Appels externes

### 2. ReentrancyGuard (OpenZeppelin)

```solidity
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    function withdraw() public nonReentrant {
        // Protection par mutex
    }
}
```

### 3. Pull Payment Pattern

Séparer comptabilité et transfert:
```solidity
function queueWithdrawal() public { /* ... */ }
function claimPendingWithdrawal() public { /* ... */ }
```

---

## 📚 Références

- [Ethereum Smart Contract Best Practices](https://consensys.github.io/smart-contract-best-practices/)
- [OpenZeppelin ReentrancyGuard](https://docs.openzeppelin.com/contracts/4.x/api/security#ReentrancyGuard)
- [Slither Documentation](https://github.com/crytic/slither)
- [The DAO Hack Explained](https://www.coindesk.com/understanding-dao-hack-journalists)

---

## 👤 Auteur

Projet d'audit - Cours Blockchain (Cybersécurité)

**Date de validation:** 6 janvier 2026
