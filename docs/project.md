# Sujet 1 - Attaque de Réentrance (Reentrancy Attack)

## Descriptif
La réentrance est l'une des vulnérabilités les plus célèbres en Ethereum. Elle survient lorsqu'un contrat envoie des ethers avant d'avoir mis à jour l'état interne, permettant à un attaquant de rappeler la fonction et de voler plus que son solde.

Le but de ce mini-projet est de comprendre cette vulnérabilité, de l'exploiter via un contrat attaquant, et de proposer une version sécurisée du contrat initial.

## Étapes à suivre
1. Écrire un contrat vulnérable.
2. Écrire un contrat attaquant utilisant.
3. Exécuter l'attaque sur Ganache ou Hardhat.
4. Implémenter une version sécurisée avec :
5. Rédiger un mini rapport + préparer une présentation.

## Retour attendu (livrables)
- Contrat vulnérable
- Contrat attaquant
- Contrat sécurisé
- Tests Hardhat/Ganache
- Rapport PDF
- Présentation
