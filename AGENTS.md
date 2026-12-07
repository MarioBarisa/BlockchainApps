# Pravila projekta

## Projekt
- Naziv: ProofNews
- Zajednica: Čitatelji vijesti i autori AI sažetaka.
- Opis: ProofNews omogućuje autorima da registriraju digitalni otisak AI sažetka vijesti na Sepoliji, a čitateljima da provjere integritet prikazanog sažetka.

## Stack (koristi točno ove verzije)
- Frontend: Vue 3 (script setup), Pinia, Vite, u mapi frontend/
- Pametni ugovori (od T4): Solidity ^0.8.24, OpenZeppelin Contracts 5.x,
  Hardhat 3 (ESM, TypeScript), testovi: Mocha + ethers v6
- Mreža: Sepolia (chainId 11155111)
- Izgled: DaisyUI

## Pravila rada
- Prije pisanja koda predloži kratak plan i pričekaj potvrdu.
- Mijenjaj samo datoteke potrebne za zadatak.
- Ne dodaj nove biblioteke bez pitanja.
- Svaka nova funkcija ugovora mora imati test, uključujući neuspješan slučaj.
- Za slanje ETH-a koristi call s provjerom, nikad transfer.
- Poruke u require piši bez dijakritike.
- Nikad ne traži, ne ispisuj i ne spremaj privatne ključeve.
- Na kraju ukratko objasni što si promijenio i zašto.
- Ne diraj git osim ako te ja to ne pitam.
- Dodao student:
  - Write code optimized for a junior developer to understand. Prefer linear & procedural
  - Keep the codebase simple and maintainable. Avoid unnecessary complexity.
  - Follow the existing code style and conventions.
  - Comments should be only in Croatian, in most important / crucial places and be as short as possible
  - Keep the code clean and organized.
  - App specific instructions:
    - dont make up SVG use predefined libraries
    - after each big change do a lint to check for potential issues
    - after installing packages do vulnerability check of all installed deps.
## Greške koje je AI već radio u ovom projektu
- 
