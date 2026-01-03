# 📝 Rapport d'Audit - Attaque de Réentrance

> **Audit de Sécurité des Smart Contracts**  
> Projet Blockchain - Cybersécurité  
> Date: Décembre 2024

---

## 📌 Résumé Exécutif

| Élément | Détail |
|---------|--------|
| **Type d'audit** | Manuel + Analyse Statique (Slither) |
| **Vulnérabilité** | Reentrancy (Réentrance) |
| **Sévérité** | 🔴 **CRITIQUE** |
| **Impact** | Perte totale des fonds du contrat |
| **Statut** | Corrigée dans SecureBank.sol |

---

## 1. Introduction

### 1.1 Objectif

Ce rapport documente l'analyse de sécurité d'un smart contract de type "banque" sur Ethereum, démontrant la vulnérabilité de réentrance et sa correction.

### 1.2 Méthodologie

1. **Audit Manuel** - Revue de code ligne par ligne
2. **Analyse Statique** - Utilisation de **Slither** (Trail of Bits)
3. **Tests Dynamiques** - Suite de tests Hardhat avec exploitation

---

## 2. Vulnérabilité Identifiée

### 2.1 Description Technique

**Fichier:** `VulnerableBank.sol`  
**Fonction:** `withdraw()`  
**Lignes:** 50-70

```solidity
function withdraw() public {
    uint256 balance = balances[msg.sender];
    require(balance > 0, "Insufficient balance");
    
    // ❌ VULNÉRABILITÉ: Appel externe AVANT mise à jour de l'état
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success, "Transfer failed");
    
    // ❌ Mise à jour TROP TARDIVE
    balances[msg.sender] = 0;
}
```

### 2.2 Vecteur d'Attaque

1. L'attaquant déploie un contrat malveillant avec une fonction `receive()`
2. L'attaquant dépose 1 ETH dans VulnerableBank
3. L'attaquant appelle `withdraw()`
4. VulnerableBank envoie 1 ETH → déclenche `receive()` de l'attaquant
5. `receive()` appelle `withdraw()` à nouveau (balance toujours = 1 ETH)
6. Boucle jusqu'à épuisement des fonds

### 2.3 Impact

- **Financier:** Drainage complet des fonds du contrat
- **Réputation:** Perte de confiance des utilisateurs
- **Légal:** Responsabilité potentielle

---

## 3. Résultats de l'Analyse Statique (Slither)

### 3.1 Commande Exécutée

```bash
slither contracts/VulnerableBank.sol
```

### 3.2 Sortie de Slither - VulnerableBank.sol

```
INFO:Detectors:
Reentrancy in VulnerableBank.withdraw() (contracts/VulnerableBank.sol#50-70):
    External calls:
    - (success,None) = msg.sender.call{value: balance}() (contracts/VulnerableBank.sol#62)
    
    State variables written after the call(s):
    - balances[msg.sender] = 0 (contracts/VulnerableBank.sol#67)

contracts/VulnerableBank.sol analyzed (1 contracts with 100 detectors), 5 result(s) found
```

### 3.3 Interprétation

| Élément | Explication |
|---------|-------------|
| **External calls** | Slither détecte l'appel `msg.sender.call{value}()` à la ligne 62 |
| **State variables written after** | La variable `balances` est modifiée APRÈS l'appel externe |
| **Conclusion** | C'est exactement le pattern de vulnérabilité de réentrance! |

### 3.4 Commande pour Audit Complet

```bash
slither . --hardhat-ignore-compile
```

**Résultat:** 4 contrats analysés, 13 résultats trouvés (incluant la reentrancy)

---

## 4. Démonstration de l'Attaque

### 4.1 Configuration du Test

| Paramètre | Valeur |
|-----------|--------|
| Victimes | 2 utilisateurs |
| Dépôt par victime | 5 ETH |
| Investissement attaquant | 1 ETH |
| Total dans la banque | 10 ETH |

### 4.2 Résultat de l'Attaque

```
╔══════════════════════════════════════════════════════╗
║         EXECUTING REENTRANCY ATTACK                  ║
╚══════════════════════════════════════════════════════╝

[BEFORE ATTACK]
  Bank Balance:     10.0 ETH
  Attacker Balance: 0.0 ETH

[ATTACK] Deploying with 1.0 ETH...

[AFTER ATTACK]
  Bank Balance:     0.0 ETH
  Attacker Balance: 11.0 ETH
  Reentry Count:    11 recursive calls

[RESULT] ATTACK SUCCESSFUL!
  Stolen Amount:    11.0 ETH
  Investment:       1.0 ETH
  Profit:           10.0 ETH
```

### 4.3 Commande pour Reproduire

```bash
npx hardhat test
```

---

## 5. Remédiation

### 5.1 Corrections Implémentées

**SecureBank.sol** implémente 3 couches de protection:

#### Protection 1: Pattern Checks-Effects-Interactions

```solidity
function withdraw() public {
    uint256 balance = balances[msg.sender];  // CHECK
    require(balance > 0);
    
    balances[msg.sender] = 0;                // EFFECT (avant!)
    
    (bool success, ) = msg.sender.call{value: balance}("");
    require(success);                        // INTERACTION (après!)
}
```

#### Protection 2: ReentrancyGuard (OpenZeppelin)

```solidity
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SecureBank is ReentrancyGuard {
    function withdraw() public nonReentrant {
        // Mutex empêche les appels réentrants
    }
}
```

#### Protection 3: Pull Payment Pattern

```solidity
function queueWithdrawal() public { /* Queue la demande */ }
function claimPendingWithdrawal() public { /* Réclame les fonds */ }
```

### 5.2 Validation de la Correction

```
╔══════════════════════════════════════════════════════╗
║      ATTEMPTING ATTACK ON SECURE BANK                ║
╚══════════════════════════════════════════════════════╝

[BEFORE ATTACK]
  Bank Balance:     10.0 ETH

[ATTACK] Attempting reentrancy with 1.0 ETH...

[RESULT] ATTACK BLOCKED! ✓
  Bank Balance After: 10.0 ETH
  All funds are SAFE!
```

---

## 6. Recommandations

### Priorité Haute 🔴

1. **Toujours** utiliser le pattern Checks-Effects-Interactions
2. **Toujours** utiliser `ReentrancyGuard` pour les fonctions manipulant des fonds
3. **Éviter** `call{value}()` quand possible

### Priorité Moyenne 🟡

4. Implémenter le Pull Payment Pattern pour les retraits groupés
5. Ajouter des limites de retrait quotidiennes
6. Utiliser des outils d'audit automatisés (Slither, Mythril)

### Priorité Basse 🟢

7. Documenter toutes les interactions externes
8. Effectuer des audits réguliers
9. Mettre en place un programme de bug bounty

---

## 7. Conclusion

| Aspect | Résultat |
|--------|----------|
| Audit manuel | ✅ Vulnérabilité identifiée |
| Analyse Slither | ✅ Reentrancy détectée automatiquement |
| Exploitation | ✅ Attaque réussie sur VulnerableBank |
| Correction | ✅ SecureBank résiste à l'attaque |
| Tests | ✅ 5/5 tests passent |

---

## 8. Annexes

### A. Commandes Utilisées

```bash
# Installation
npm install
pip install slither-analyzer

# Compilation et Tests
npx hardhat compile
npx hardhat test

# Audit Slither
slither contracts/VulnerableBank.sol
slither . --hardhat-ignore-compile
```

### B. Fichiers du Projet

| Fichier | Description |
|---------|-------------|
| `VulnerableBank.sol` | Contrat vulnérable |
| `Attacker.sol` | Contrat d'exploitation |
| `SecureBank.sol` | Contrat sécurisé |
| `ReentrancyAttack.test.ts` | Suite de tests |

---

**Fin du Rapport d'Audit**
