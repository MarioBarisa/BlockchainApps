# ProofNews

Autor: Mario Bariša 4.godina FIPU

Projekt web aplikacije i API-ja za registraciju i provjeru integriteta AI sažetaka vijesti. Na Ethereum blockchain sprema se hash zapisa, a puni sadržaj u MongoDB. ERC-20 token PNP evidentira uspješne registracije.

Frontend je u `frontend/`, a ugovori, testovi i skripte za lokalnu mrežu u [hardhat/](hardhat/README.md). Zajednička specifikacija i dnevnik ostaju u `docs/`.

## Objava na Sepoliji

- **Token** `0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792` ([Etherscan](https://sepolia.etherscan.io/address/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792))
- **Transakcija objave** [0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893](https://sepolia.etherscan.io/tx/0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893) u bloku `12242446`
- **Prva dodjela bodova** [0x5a191b043c39ce0a98c35e86a4be96896ac5182dc8f4660c9b568b4ef69d8d56](https://sepolia.etherscan.io/tx/0x5a191b043c39ce0a98c35e86a4be96896ac5182dc8f4660c9b568b4ef69d8d56) izdala je `1 PNP` registracijom probnog zapisa u bloku `12242584`.
- **Verificirani kod** [ProofNewsToken na Sourcifyju](https://repo.sourcify.dev/11155111/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792) s potpunim podudaranjem bytecodea (`exact_match`).
- [ProofNewsRegistry](https://sepolia.etherscan.io/address/0x0a8ab3F269ee9513008a1c8b25404714568A7E2b) objavljen je za taj token. [Transakcija objave registra](https://sepolia.etherscan.io/tx/0xaea1222506fcb2351dc832f0a59ac0b796a59b9fc3e41c2c6628b41354e6a511)
- Registar je povezan s tokenom. [Transakcija povezivanja](https://sepolia.etherscan.io/tx/0xba834fd3a50de6b0f76a14a6a7702a2f9e34e84229fb15151687dbc7d88d1ce8)

### Prva registracija dokaza

Postupak prve registracije počinje iz korijena projekta. Ove su naredbe korištene za objavu registra uz postojeći token i razvojni račun.

```sh
cd hardhat
export TOKEN_ADDRESS=0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792
export SERVER_SIGNER_ADDRESS=0x898e85e44F379a9616635964222d0a98A8a5BE59
npx hardhat run scripts/deploy-registry.js --network sepolia
```

Za jednokratno povezivanje upotrijebi hash transakcije objave registra. Skripta provjerava kod i parametre konstruktora prije poziva `setRegistry`.

```sh
REGISTRY_DEPLOY_TX='HASH_OBJAVE_REGISTRA' npx hardhat run scripts/deploy-registry.js --network sepolia
```

Za Vježbu 6 razvojni račun potpisuje i registrira jedan jasno označen probni zapis.

```sh
EXERCISE_DEMO=1 npx hardhat run scripts/register-proof.js --network sepolia
```

Jedna uspješna registracija izdaje **1 PNP** i ostavlja događaje `ProofRegistered` i `Transfer`.

Za redovni zapis zadaje se `PROOF_FILE` s putanjom do potvrde koja sadrži `generationId`, `contentHash`, `creator`, `signerVersion` i `signature`. Transakciju šalje račun iz polja `creator`.
