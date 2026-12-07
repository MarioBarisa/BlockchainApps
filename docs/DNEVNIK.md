# AI dnevnik

## T1 — Postavljanje projekta (datum)
- Cilj termina: Napraviti osnovni kostur projekta.
- Najkorisniji prompt (kopiran u cijelosti): Ovo je početno stanje projekta. Još nemam specifično / spcifičnu ideju što želim da moj projekt radi / koja je tema navedenog. Napravi mi osnovni frontend kostur aplikacije koja implementira Web3 / Blokchain tehnoglogiju. Pitaj pitanja za preciziranje izgleda. Neka app odmah bude desktop & mobile frinedly i od početka implementiraj theming support za daisyUI. 
- Što je AI napravio dobro: Dobro je postavio kostur projekta.
- Što je AI napravio drugačije nego što sam očekivao:
- Što sam dodao u AGENTS.md: Minimalne dopune za odžavanje kvalitete projekta.
- Model: Deepseek V4.1 high
- Provjera:
- Commit: 1. f8f1bb6f20e65edb39461147bad172cef778adcf , 2. a0d95cc5a7d269390826b66e2290ba21e43d27f9

## T2 — Spajanje na Testnet (datum)
- Cilj termina: Spojiti se na Sepolia ETH testnet
- Najkorisniji prompt (kopiran u cijelosti): Napravi izmjene na forntendu da se može user spojiti sa svojim ETH ( Sepolia ) walletom i slati i primati seplia tokene.
- Što je AI napravio dobro: Dobro je postavio kostur walleta.
- Što je AI napravio drugačije nego što sam očekivao: --
- Što sam dodao u AGENTS.md: ništa od zadnji puta
- Model: GPT 6.1 Sol medium
- Provjera: T2 još čeka poveznicu na potvrđeni prijenos Sepolia ETH-a iz wallet sučelja. U javnoj povijesti poznatog razvojnog računa pronađeni su pozivi i objave ugovora, bez izlaznog ETH prijenosa s iznosom većim od nule. [Blockscout](https://eth-sepolia.blockscout.com/address/0x898e85e44F379a9616635964222d0a98A8a5BE59?tab=txs)
- Commit: 1. ab8b8ae8177cb42d7acbe001ff6ae734b90e50f3 , 2. 61f5efb68fcb85e4ce34e4f996ad78fafd0739cf

## T3: specifikacija, prva verzija i T3 Kritičar
- Cilj termina: Napraviti osnovnu specifikaciju aplikacije
- Najkorisniji prompt (kopiran u cijelosti): Promptovi sa 3. Vježbe ( svi )
- Što je AI napravio dobro: Relativno dobro je pohavato osnovnu ideju pametnog ugovora.
- Što je AI napravio drugačije nego što sam očekivao: Išao je komplicirati bez potrebe.
- Što sam dodao u AGENTS.md: ništa od zadnji puta
- Model: GPT 6.1 Sol high
- Commit: 1. 06766fe471af6c2edb6638d9e246b9adde7f93cc , 2. 96837748cf70484ad8926e88a07eb3a4379f0e83
- **Odluke kritičara:** N1 prihvaćen je djelomično, za N3 prihvaćeno je pojašnjenje uz odbijen novi revert, a za N11 prihvaćena je operativna zaštita uz odbijeno proširenje domene. Ostali nalazi prihvaćeni su uz kriterije provjere. [Odluke i obrazloženja N1–N11](SPEC.md#obrada-nalaza-recenzije-i-minimalne-dopune)
| ID | Vrsta | Točan odjeljak | Nalaz | Predloženi kriterij prihvaćanja |
| --- | --- | --- | --- | --- |
| N1 | Moguća administratorska zlouporaba | **Funkcije → Token: ProofNewsToken → setRegistry**; **Odluke o tokenu** | `setRegistry` provjerava samo da adresa ima kod. Vlasnik može povezati ugovor koji poziva `mintProof` bez registriranja dokaza. Time prestaje vrijediti tvrdnja da PNP saldo predstavlja broj registracija. Pogrešna veza ujedno je nepovratna. | **Zadano:** kandidat za registar ima kod, ali nije dopuštena implementacija ProofNewsRegistry ili njegov `token()` pokazuje na drugi token. **Kada:** vlasnik pozove `setRegistry`. **Tada:** poziv pada s `"Neispravan registar"` i veza ostaje nepostavljena. Specifikacija mora odrediti kako se prepoznaje dopuštena implementacija; sama prisutnost koda nije dovoljna. |
| N2 | Kontradikcija | **Odluke o modulu → Potpisana potvrda ProofNewsa**; **Što se NE sprema na blockchain → Potvrda** | Prvi odjeljak zahtijeva spremanje početne potvrde prije predaje korisniku, dok drugi kaže da se potpis i verzija **smiju** spremiti. Obnova potvrde ovisi o njihovu postojanju, pa pohrana ne može biti neobvezna. | **Zadano:** sadržaj je spremljen i početna potvrda potpisana. **Kada:** spremanje potpisa ili njegove verzije ne uspije. **Tada:** API vraća HTTP 503 i `"Spremanje zapisa nije uspjelo"` te ne vraća uspješan odgovor s potvrdom spremnom za registraciju. |
| N3 | Kontradikcija i rubni slučaj | **Funkcije → transferOwnership**, u oba ugovora; **K14** | Funkcija zabranjuje samo nultu adresu, pa dopušta prijenos na trenutačnog vlasnika. K14 istodobno zahtijeva da stari vlasnik izgubi ovlasti, što u tom slučaju nije moguće. | **Zadano:** vlasnik ugovora je A. **Kada:** A pozove `transferOwnership(A)`. **Tada:** poziv pada s `"Vlasnik je vec postavljen"`, vlasništvo ostaje isto i nema novog događaja. Alternativno treba izričito dopustiti taj slučaj i suziti K14. |
| N4 | Nepokriven rubni slučaj | **Funkcije → Web i API funkcije → POST /api/generations**; **K17, K30** | Nije definirano ponavljanje istog HTTP zahtjeva nakon izgubljenog odgovora. Poslužitelj može uspješno generirati i spremiti sadržaj, a korisnikov ponovni pokušaj izazvati novi AI poziv, novi trošak i novi ID. Ponovni pokušaj blockchain registracije ne pokriva taj slučaj. | **Zadano:** zahtjev s identifikatorom zahtjeva R već je završio, ali odgovor nije stigao korisniku. **Kada:** korisnik ponovi iste ulaze s R. **Tada:** dobiva isti generationId i sadržaj, bez novog AI poziva. Ponovna uporaba R s drugim ulazima vraća HTTP 409 i `"Zahtjev je vec iskoristen s drugim podacima"`. |
| N5 | Moguća korisnička zlouporaba | **Funkcije → Web i API funkcije**; **Što se NE sprema na blockchain** | Generiranje je javno, a svaki uspješan rezultat trajno se sprema i kada korisnik nikada ne plati registraciju. Nisu definirana ograničenja učestalosti ili istodobnih zahtjeva. Korisnik s valjanim AI ključem može opterećivati dohvat izvora, kompresiju i bazu bez ijedne blockchain transakcije. | **Zadano:** ista IP adresa već ima 3 aktivna zahtjeva generiranja. **Kada:** pošalje četvrti. **Tada:** API vraća HTTP 429 i `"Previse istodobnih zahtjeva"` prije dohvata izvora i AI poziva. Broj 3 predložena je granica koju treba prihvatiti ili zamijeniti. |
| N6 | Nepokriven način zaobilaženja zaštite | **Odluke o modulu → AI servisi, izvori i ulazna ograničenja → Dohvat**; **K21–K23** | Zabranjene su privatne adrese, ali nema kriterija za promjenu DNS odgovora između provjere URL-a i povezivanja. Provjera domene prije zahtjeva ne jamči da HTTP klijent zatim pristupa provjerenoj adresi. Taj slučaj obrađuju i [OWASP smjernice za SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html). | **Zadano:** domena pri početnoj provjeri pokazuje na javnu adresu, a pri povezivanju ili preusmjeravanju na privatnu adresu. **Kada:** ProofNews pokuša dohvat izvora. **Tada:** ne šalje zahtjev privatnoj adresi, vraća HTTP 400 i `"Neispravna poveznica izvora"` te ne poziva AI. |
| N7 | Neodređena sigurnosna politika | **Odluke o modulu → Potpisana potvrda ProofNewsa**; **K40, K43** | Nije razlikovana redovna promjena potpisnika od opoziva zbog kompromitacije ključa. Obnova prihvaća početni potpis prema povijesnoj evidenciji, ali nije određeno smije li se obnavljati potvrda verzije proglašene kompromitiranom. Postojanje potpisa tada nije pouzdana potvrda izvornog generiranja. | **Zadano:** operator je staru potpisničku verziju označio kompromitiranom. **Kada:** zatraži se obnova još neregistriranog zapisa koji se oslanja samo na tu verziju. **Tada:** API vraća HTTP 409 i `"Potvrda je opozvana"` te ne izdaje novu potvrdu. Redovna rotacija bez kompromitacije ostaje zaseban slučaj. |
| N8 | Moguće pogrešno predstavljanje rezultata | **Funkcije → Web i API funkcije → provjeri**; **Tri rezultata provjere**; **K47–K48** | Poziv provjere bez `record` provjerava sadržaj iz MongoDB-a. Nije izričito propisano da vlastito web sučelje rezultat veže uz tekst koji korisnik upravo vidi ili provjerava. Sučelje bi moglo prikazati izmijenjen sažetak, poslati samo ID i dobiti `original` za drugi, spremljeni sadržaj. | **Zadano:** u web provjeri prikazan je izmijenjeni sažetak uz ID izvornog dokaza. **Kada:** korisnik klikne „Provjeri”. **Tada:** provjerava se upravo prikazani sadržaj i rezultat je `verified: false`, `result: "not_original"`; sučelje ga ne zamjenjuje izvornim sadržajem iz baze prije usporedbe. |
| N9 | Nedovoljno određen kriterij provjere | **Kriteriji prihvaćanja → K28** | K28 tvrdi da ključ nije pohranjen ili zabilježen, ali ne određuje koje se pohrane, dnevnici i izlazi pregledavaju. Bez definiranog opsega provjere nije jasno što predstavlja dokaz prolaska, osobito kod grešaka i posredničkog HTTP zapisivanja. | **Zadano:** test koristi prepoznatljiv probni API ključ i odvojeno simulira uspjeh, provider grešku i grešku baze. **Kada:** svaki zahtjev završi. **Tada:** ključ se ne pojavljuje u MongoDB-u, preglednikovoj pohrani, aplikacijskim/proxy logovima ni javnim odgovorima; novi zahtjev bez ključa vraća `"API kljuc je obavezan"`. |
| N10 | Nepokrivena granica ulaza | **Odluke o modulu → AI servisi, izvori i ulazna ograničenja**; **K21, K23** | „Unicode znak” nije dovoljno precizna jedinica. Broj Unicode kodnih točaka, UTF-16 jedinica i vizualnih znakova može se razlikovati. Različite implementacije zato mogu različito prihvaćati iste promptove na granici. | **Zadano:** duljina se definira brojem Unicode kodnih točaka, a testni AI adapter prihvaća zahtjev. **Kada:** korisnik pošalje prompt od 10.000 znakova izvan osnovne Unicode ravnine, zatim od 10.001 takvog znaka. **Tada:** prvi prolazi provjeru duljine, a drugi vraća HTTP 400 i `"Prompt je predug"`. |
| N11 | Nepokriven slučaj razvojnog okruženja | **Opis → Blockchain**; **Potpisana potvrda ProofNewsa**; **K39, K59** | Nije obrađen reset Remix VM-a nakon kojeg se mogu ponoviti chainId, adresa ugovora, potpisnik i njegova verzija. Ako su svi potpisani podaci ponovno isti, stara potvrda nema oznaku koja razlikuje dvije instance deploymenta. EIP-712 razlikuje samo uključena polja domene. ([EIP-712](https://eips.ethereum.org/EIPS/eip-712#definition-of-domainseparator)) | **Zadano:** sačuvana je potvrda prije reseta VM-a, a novi deployment ponavlja chainId i adresu registra. **Kada:** korisnik pokuša staru potvrdu na novoj instanci. **Tada:** registracija pada s `"Nevaljana potvrda ProofNewsa"`. Specifikacija treba odrediti razlikovanje instanci, primjerice jedinstvenom domenom ili obveznim novim potpisnikom. |

## T3: Ispravak pronađenih problema spec-a
- Cilj termina: Ispraviti problematike koje je pronašao kritičar
- Najkorisniji prompt (kopiran u cijelosti): Sada na kraju SPEC-a dodaj dio u kojem adresiraš pronađene probleme te minimalni kirurški fix kojim se oni rješavaju unutar SPEC-a.
- Što je AI napravio dobro: Dobro je svatio da želim minimalne kirurške izmjene umjesto velikih pormjena / opesga
- Što je AI napravio drugačije nego što sam očekivao: ništa
- Model: GPT 6.1 Terra xhigh ultrafast
- Što sam dodao u AGENTS.md: ništa od zadnji puta
- Commit: 1. 39b03d130eee303e78289973428b7cc050e9dec4
 
## T3: sucelje i sljedivost
- Cilj termina: Napraviti osnovni blockchian backbone
- Najkorisniji prompt (kopiran u cijelosti): -
- Što je AI napravio dobro: Relativno dobro je pohavato osnovnu ideju pametnog ugovora.
- Što je AI napravio drugačije nego što sam očekivao: ništa
- Što sam dodao u AGENTS.md: 'Ne diraj git osim ako te ja to ne pitam.'
- Model: GPT 6.1 Sol High
- Commit: 1. 1e4244b1b61385eaa02081d37a2b624ba5dfd1b3

## T3: token
- Cilj termina: Porvjera rada na RemixVM
- Najkorisniji prompt (kopiran u cijelosti): -
- Što je AI napravio dobro: -
- Što je AI napravio drugačije nego što sam očekivao: -
- Što sam dodao u AGENTS.md: -
- Model: GPT 6.1 Sol High
- Commit: 1. d3d8f96884962fe8f0b9168d19ee3dce88a7dbdf

### Provjera tokena u Remix VM-u 

Ugovor: ProofNewsToken, adresa `0xa131AD247055FD2e2aA8b156A11bdEc81b9eAD95`.

- Račun A (početni vlasnik): `0xAb8483F64d9C6d1EcF9b849Ae677dD3315835cb2`.
- Račun B (novi vlasnik nakon K14): `0x5B38Da6a701c568545dCfcB03FcB875f56beddC4`.
- Dokazi provjere: stvarni izlazi iz Remix VM konzole koje je dostavio korisnik.

| Kriterij | Što sam kliknuo | Očekivano | Dobiveno (poruka iz konzole) |
| --- | --- | --- | --- |
| K14 — uspješan prijenos vlasništva | S računa A pozvao `transferOwnership(B)`, uz Value 0 wei. | Transakcija uspijeva, vlasništvo prelazi s A na B i emitira se `OwnershipTransferred(A,B)`. | `status: 1 Transaction mined and execution completed`; `logs: 1`; događaj `OwnershipTransferred` navodi A kao prethodnog, a B kao novog vlasnika. |
| K13 — zabrana neovlaštenog upravljanja | Nakon K14 s računa A ponovno pozvao `transferOwnership(address)`. | Poziv pada s porukom `Nisi vlasnik` jer A više nije vlasnik. | Transakcija je poništena (`revert`); `Reason provided by the contract: "Nisi vlasnik"`; `logs: 0`. |
| K10 — zabrana prijenosa tokena | S računa B pozvao `transfer(address,uint256)`. | Poziv pada s porukom `Prijenos tokena nije dopusten`. | Poziv (`call`) završava s `revert`; `Reason provided by the contract: "Prijenos tokena nije dopusten"`. |

Transakcija K14: `0x776d3a7328c6673ee0b950f823e3a7fa5f6c841c7b378312bd0949c8f4569bb9`; blok 3; trošak transakcije 29.051 gas.

Zaključak: sva tri dostavljena rezultata odgovaraju očekivanim ishodima iz specifikacije. U dostavljenim izlazima nisu utvrđena odstupanja koja zahtijevaju ispravak koda ili SPEC-a. K10 zabilježen je kao call, a ne kao nova transakcija. Nakon K14 vlasnička adresa je račun B.

## E4: Hardhat projekt , E4: testovi tokena, E4: Skripta za objavu

Hardhat datoteke su u `hardhat/`, pa prije pokretanja naredbi napravim `cd hardhat`.

### Vježba 4: testovi
- Prompt: Iz priloženog PDF-a potrebno je napraviti 2. dio zadatka vezanog uz testiranje. Pročitaj originalni prompt te napravi potrebne stvari s več unaprijed definiranim specsovima i konvencijama.
- Testova: 18, prolazi: 18
- Greška AI-ja koju sam uočio: Iz nekog razloga AI je uporno htio koristi Node v20 iako mu to u orignalnom PDF-u, specsu i svugdej drugdje piše da ne radi.
- **Mutacijska provjera:** `npm run test:mutation` pokrenut je u izoliranoj kopiji. Na izvornom kodu prošlo je **40/40** testova. Nakon privremenog uklanjanja provjere pozivatelja u `mintProof`, pao je **K6** (`39 passed, 1 failed`). Nakon vraćanja provjere ponovno je prošlo **40/40**. Sadržaj `ProofNews.sol` u kopiji podudara se s izvornikom.

## Vježba 4: objava na lokalnoj mreži
-   ```markdown Contract deployment: ProofNewsToken
                  Contract address:    0x0165878a594ca255338adfa4d48449f69242eb8f
                  Transaction:         0x68df0f0be6e126857b32fb151cc7c4a95d54b207bc440104dfe4d641a87fa009
                  From:                0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266
                  Value:               0 ETH
                  Gas used:            1433533 of 1433533
                  Block #7:            0x6e2f8fe441c8b4fb17bf1a4c1d1bf8da14a8ebd6e87189c75fcfc602b2cad722 
    ```
- Zašto objava troši gas, a čitanje salda ne? Objava sprema ugovor na blockchain, a čitanje salda samo dohvaća podatke i ne mijenja stanje.
- Zašto je druga transakcija (postaviAdministratora) potrošila puno manje gasa od objave? Jer mijenja samo postojeće podatke, dok se kod objave sprema cijeli kod ugovora.
- Što bi se dogodilo s ugovorom da sad ugasim npx hardhat node? Lokalno stanje bi se izgubilo i nakon ponovnog pokretanja morao bih opet objaviti ugovor.

## Vježba 5: Pregled koda i sigurnost
- Prvi pregled objasnio je zašto je naslijeđeni `unchecked` siguran pri izdavanju PNP-a, a AI pregled dodatno je uočio da kopiranje velikog odgovora neprovjerenog registra može potrošiti plin. Sva tri nalaza odbijena su uz obrazloženje u `SIGURNOST.md`.
- Prošlo je svih 20 Hardhat testova i lint. S1 potvrđuje da bivši vlasnik gubi ovlasti, a S2 da se izdani PNP ne može prenijeti ni preko `transfer` ni preko `transferFrom`. Oba su testa prošla već pri prvom pokretanju.
- **Naknadni kontrolni pokus za S1.** Commit `3733a66` zajedno je dodao testove i dokumentaciju, bez promjene ugovora. U izoliranoj kopiji privremeno sam uklonio `onlyOwner` iz `setRegistry`. S1 je pao jer je očekivao `Nisi vlasnik`, a poziv je prošao (`1 passed, 1 failed`). Nakon vraćanja provjere prošli su S1 i S2 (`2 passed`). Ovo je naknadna provjera osjetljivosti testa.
- U slotu 5 očitao sam adresu iz privatne varijable `_owner` i potvrdio da se podudara s `owner()`. Pohrana ugovora javno je čitljiva i kad je varijabla označena kao `private`, pa u ugovor ne spremam lozinke, kodove za popust ni osobne podatke.

## Vježba 6: objava na Sepoliji

```text
Mreza: sepolia | Racun: 0x898e85e44F379a9616635964222d0a98A8a5BE59
Chain ID: 11155111
Saldo: 0.04999999990164019 ETH
Transakcija objave: 0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893
Token objavljen na adresi: 0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792
Vlasnik: 0x898e85e44F379a9616635964222d0a98A8a5BE59
Blok: 12242446
Hash bloka: 0x83baf5fe3a8a91b22094e75ecbd3d37d227887dc3f8e01897b7ca247d40bc892
Gas utrosen: 9835981
Cijena gasa: 0.000152978 Gwei
Naknada: 0.000001504688701418 ETH
Status: 1
Registar: 0x0000000000000000000000000000000000000000
Etherscan: https://sepolia.etherscan.io/address/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792
```

- **Transakcija objave** uspješno je potvrđena u bloku `12242446`. Pri provjeri je imala 112 potvrda. Poslao ju je razvojni račun `0x898e85e44F379a9616635964222d0a98A8a5BE59`. Polje `To` je prazno jer se transakcijom stvara ugovor. Vrijednost je `0 ETH`. Potrošeno je `9.835.981` jedinica gasa po cijeni od `0,000152978 Gwei`, uz ukupnu naknadu od `0,000001504688701418 ETH`. [Transakcija objave](https://sepolia.etherscan.io/tx/0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893)
- **Usporedba s lokalnom objavom.** T4 i ponovljena objava u izoliranom Hardhatu (`chainId 31337`, blok `1`) potrošili su `1.433.533` jedinice gasa. Sepolia potvrda bilježi `9.835.981`, odnosno `8.402.448` više. Ulazni bytecode objave podudara se s lokalnim artefaktom. Uzrok razlike nisam utvrdio. Naknada u ETH-u računa se množenjem utrošenog gasa i efektivne cijene gasa. [Potvrda Sepolia objave](https://eth-sepolia.blockscout.com/api/v2/transactions/0x1355af4cab8791118467e252b85c12aed0c8a4315543fb7283fdda55e4644893)
- **Događaji u transakciji dodjele.** Registracija probnog zapisa potvrđena je u bloku `12242584`. `ProofRegistered` bilježi ID generacije, hash zapisa, registratora i verziju potpisa `1`. `Transfer` bilježi izdavanje `1 PNP` s nulte adrese na razvojni račun. [Događaji registracije](https://sepolia.etherscan.io/tx/0x5a191b043c39ce0a98c35e86a4be96896ac5182dc8f4660c9b568b4ef69d8d56#eventlog)
- **Greškakoju je AI napravio:** Prva skripta javila je `BAD_DATA` nakon uspješne objave jer je RPC na poziv `owner()` vratio `0x`. Popravak uzima adresu ugovora i početnog vlasnika iz potvrde transakcije. Greška `HHE3` riješena je pokretanjem iz `hardhat/`, a `HHE50000` uspješnim ponovnim unosom lozinke keystorea.
- **Verifikacija izvora.** Sourcify je potvrdio potpuno podudaranje bytecodea (`exact_match`). Blockscout je prije verifikacije prikazivao bytecode, a sada prikazuje Solidity izvor i oznaku verificiranog ugovora. Poziv `balanceOf` na Sepoliji za razvojni račun vratio je `1 PNP`. [Sourcify](https://repo.sourcify.dev/11155111/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792), [Blockscout](https://eth-sepolia.blockscout.com/address/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792?tab=contract)

```text
npx hardhat run scripts/deploy-registry.js --network sepolia

Transakcija objave registra: 0xaea1222506fcb2351dc832f0a59ac0b796a59b9fc3e41c2c6628b41354e6a511
Adresa registra: 0x0a8ab3F269ee9513008a1c8b25404714568A7E2b
Etherscan: https://sepolia.etherscan.io/tx/0xaea1222506fcb2351dc832f0a59ac0b796a59b9fc3e41c2c6628b41354e6a511
```
```text
mariobarisa@MacBook-Air hardhat % export TOKEN_ADDRESS=0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792
export SERVER_SIGNER_ADDRESS=0x898e85e44F379a9616635964222d0a98A8a5BE59
REGISTRY_DEPLOY_TX=0xaea1222506fcb2351dc832f0a59ac0b796a59b9fc3e41c2c6628b41354e6a511 npx hardhat run scripts/deploy-registry.js --network sepolia &&
EXERCISE_DEMO=1 npx hardhat run scripts/register-proof.js --network sepolia

[hardhat-keystore] Enter the password: 
Token je vec povezan s registrom: 0x0a8ab3F269ee9513008a1c8b25404714568A7E2b

[hardhat-keystore] Enter the password: 
ProofNews: probni zapis za Vjezbu 6
ID generacije: 0x333d293d4a6cf564e9791dbee4b8d0da4895f9487b18efcf0da729fd36c9d07b
Hash zapisa: 0xd7e9f8c24c7477f6fdadfba3b6d73ec9102ee6a3fe829b198653e54fa4e3917b
Transakcija registracije: 0x5a191b043c39ce0a98c35e86a4be96896ac5182dc8f4660c9b568b4ef69d8d56
Potvrdena registracija u bloku: 12242584
Etherscan: https://sepolia.etherscan.io/tx/0x5a191b043c39ce0a98c35e86a4be96896ac5182dc8f4660c9b568b4ef69d8d56
Dogadaji: ProofRegistered i Transfer (1 PNP)
Saldo clana: 1 PNP
```
## Vježba 7: sučelje, novčanik i čitanje
- **Izvoz za sučelje.** `izvezi-za-sucelje.js` iz postojeće objave zapisuje adresu, `chainId`, blok i ABI u `frontend/src/ugovori/ProofNewsToken.json`. Ispravan izvoz dao je `11155111` i blok `12242446`. Adresa s promijenjenom znamenkom nije imala ugovor na Sepoliji. Bez `--network sepolia` skripta je javila da objave nema na mreži `31337`. Oba neuspjela pokušaja ostavila su izvezeni JSON identičnim.
- **Pregled koda.** Saldo se prije čitao preko mini API-ja, a profil je prikazivao ETH povijest. Sada `getReadContract` provjeri mrežu i otvori ugovor iz izvezenog ABI-ja s ethers v6 `BrowserProviderom`, bez signera. `forgetReadProvider` odbaci stari provider pri promjeni mreže. `readSepoliaToken` čita `balanceOf` i uspoređuje račun s `owner()`. `readSepoliaAwards` čita mint događaje od bloka objave. Store čuva rezultate za prikaz kao obične podatke, a provider je u varijabli modula.
- **Pogrešna mreža i promjena računa.** U provjeri Vue sučelja s probnim wallet providerom Mainnet je prikazao očekivani Sepolia `chainId 11155111`. Povratak na Sepoliju vratio je prikaz bez osvježavanja stranice. Razvojni račun prikazao je **Administrator, 2 PNP**, a druga javna adresa **Član, 0 PNP**. Čitanja su izvršena na javnom Sepolia RPC-u.
- **Usporedba.** Saldo u Vueu i `balanceOf` na Blockscoutu dali su **2 PNP**. Tablica ima **dvije dodjele**, u blokovima `12287626` i `12242584`. Obje transakcije vidljive su u [Etherscan Events](https://sepolia.etherscan.io/address/0x10767F8B24f37B13a3e75fbEA7d7472c3e3Aa792#events).
- **Zašto čitanje ne traži potpis ni gas.** Saldo se čita s `eth_call`, a događaji s `eth_getLogs`. Ti pozivi samo čitaju stanje Sepolije. `chainId` sprječava čitanje iste adrese na drugoj mreži. Od bloka objave čitam jer prije njega token nije postojao.
- **Zadaci:**
  - Prikaz ssalda i uloge na frontendu:
      * ProofNews · Sepolia
        Tvoj PNP saldo
        2 PNP
        Uloga
        Administrator
        Dodjele PNP-a 2
        Član Iznos Razlog Blok Transakcija
        0x898e85e44F379a9616635964222d0a98A8a5BE59
        1 PNP Registracija dokaza 12287626 0x60b6daa6…
        0x898e85e44F379a9616635964222d0a98A8a5BE59
        1 PNP Registracija dokaza 12242584 0x5a191b04…

  - Krivo spajanje: ukoliko se odabere kriva mreža frontendprikazuje error: "Očekivana mreža: Sepolia (chainId 11155111).".
  - Spajanje na drugi wallet putem metamska promjeni trenutni wallet u aplikaciji.



