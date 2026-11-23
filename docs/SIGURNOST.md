# Sigurnosni pregled: ProofNewsToken (PNP)


| # | Provjera | Rezultat | Napomena |
|---|---|---|---|
| P1 | Za svaku funkciju koja mijenja stanje: tko je smije pozvati? Odgovara li to matrici ovlasti u SPEC-u? | U redu | `constructor` (r. 14) postavlja objavitelja kao vlasnika. `setRegistry` (r. 22–37) smije vlasnik jednom, `mintProof` (r. 40–46) samo povezani registar, a `transferOwnership` (r. 69–72) samo trenutačni vlasnik. |
| P2 | Postoji li funkcija koja mijenja stanje, a nema nikakvu provjeru pozivatelja? Je li to namjerno? | U redu | `constructor` (r. 14) izvršava se jednom pri objavi i namjerno dodjeljuje vlasništvo objavitelju. `setRegistry` (r. 22) i `transferOwnership` (r. 69) koriste `onlyOwner`, a `mintProof` (r. 40–41) provjerava adresu registra. Zato za ostale adrese nema otvorene funkcije koja mijenja stanje. |
| P3 | Koristi li ugovor igdje `tx.origin`? | U redu | `constructor` (r. 14) i `mintProof` (r. 40–41) koriste `msg.sender`. `_checkOwner` (r. 80–81) koristi `_msgSender()`, koji u `Context.sol` (r. 17–19) vraća `msg.sender`. Nijedna provjera ovlasti ne koristi `tx.origin`. |
| P4 | Provjeravaju li se svi ulazi: nulta adresa, 0, najveći iznos, duljina teksta? | U redu | `setRegistry` (r. 22–34) odbija adresu bez koda, uključujući nultu, i zahtijeva točno 32 bajta povrata s adresom ovog tokena. `mintProof` (r. 40–45) odbija nultog primatelja i punu ponudu te izdaje fiksno 1 PNP. `transferOwnership` (r. 69–71) odbija nultu adresu. `transfer`, `transferFrom` i `approve` (r. 49–61) odbijaju svaki iznos. `constructor` (r. 14) koristi fiksne metapodatke, bez tekstualnog ulaza. |
| P5 | Može li netko zaobići pravilo preko naslijeđene funkcije (npr. `transfer`, `transferFrom`, `approve`, `renounceOwnership`)? | U redu | `transfer`, `transferFrom` i `approve` (r. 49–61) te `renounceOwnership` (r. 75–76) imaju bezuvjetni `revert`. `allowance` (r. 64–65) uvijek vraća 0. `ERC20._burn` (r. 241–246 u `ERC20.sol`) interna je funkcija, a token ne izlaže `burn`, `burnFrom` ni `permit`. |
| P6 | Ima li blok `unchecked` ili verziju Solidityja ispod 0.8? | U redu | `pragma` (r. 2) je `^0.8.24` i sam token nema `unchecked`. Na jedinom dostupnom putu ažuriranja salda, `mintProof` (r. 43–45), OpenZeppelinov `_update` provjereno povećava ukupnu ponudu prije `unchecked` povećanja salda (`ERC20.sol`, r. 188–212). Budući da saldo ne može premašiti ponudu, to povećanje ne može prijeći `uint256`. Ostali `unchecked` blokovi u `ERC20.sol` pripadaju nedostupnim putovima prijenosa, spaljivanja ili trošenja odobrenja. |
| P7 | Ima li petlju preko niza koji raste? | U redu | `setRegistry` (r. 22–37), `mintProof` (r. 40–46) i `transferOwnership` (r. 69–72) nemaju petlji. Izdavanje ažurira ponudu i saldo jednog primatelja, ne prolazi kroz popis vlasnika. |
| P8 | Ima li ugovor tajnu ili osobni podatak u varijabli? | U redu | `registry` (r. 11), metapodaci iz `constructor` (r. 14), salda i odobrenja (`ERC20.sol`, r. 35–42) te `_owner` (`Ownable.sol`, r. 21) čuvaju podatke potrebne tokenu. Ugovor nema polja za lozinke, ključeve, kodove ili podatke o identitetu. Adrese i salda javno su čitljivi. |
| P9 | Emitira li svaka promjena ovlasti događaj? | U redu | `setRegistry` (r. 35–36) emitira `RegistrySet`. `constructor` (r. 14) i `transferOwnership` (r. 69–71) koriste `Ownable._transferOwnership`, koji emitira `OwnershipTransferred` (`Ownable.sol`, r. 95–99). |
| P10 | Što se dogodi ako vlasnik izgubi ključ ili pozove `renounceOwnership`? | U redu | `renounceOwnership` (r. 75–76) uvijek pada. Gubitkom ključa gube se mogućnost prijenosa vlasništva i prvo povezivanje registra ako još nije obavljeno (r. 22 i 69). Već povezani registar može nastaviti izdavati PNP (r. 40–45), a javna čitanja ostaju dostupna. SPEC namjerno ne predviđa oporavak vlasničkog ključa. |

## Nalazi AI pregledavača

| # | Nalaz | Ozbiljnost (AI) | Odluka | Razlog | Test |
|---|---|---|---|---|---|
| N1 | `setRegistry` (r. 26–29) kopira cijeli povrat `token()` prije provjere duljine. Ako kopiranje iscrpi gas, poziv pada bez poruke iz K60. AI predlaže ograničiti kopiranje na 32 bajta i provjeriti stvarnu duljinu. | Niska | Odbijen | Iscrpljenje gasa pri kopiranju iznimno velikog povrata rizik je pokušaja povezivanja s neprovjerenim kandidatom. Poziv može pokrenuti samo vlasnik, stanje i događaji ostaju nepromijenjeni te vlasnik može ponoviti povezivanje. SPEC zahtijeva provjeru koda i parametara registra prije povezivanja. Odstupanje u poruci pod tim uvjetom bilježi se kao rizik pri objavi. | - |
| N2 | `setRegistry` (r. 24–35) potvrđuje adresu iz `token()`, a `mintProof` (r. 40–45) povjerava izdavanje povezanom registru. AI predlaže provjeru objavljenog koda i parametara. | Informativno | Odbijen | To je izričita granica povjerenja u SPEC-u (r. 95). Jedna jedinica po registraciji ovisi o ispravnoj implementaciji i povezivanju pregledanog registra. | - |
| N3 | `transferOwnership` (r. 69–72) prihvaća nenultu adresu koja možda ne može izvršavati vlasničke pozive. AI predlaže provjeru primatelja prije prijenosa. | Informativno | Odbijen | SPEC izričito predviđa izravni prijenos na nenultu adresu i ne predviđa oporavak vlasničkih ovlasti (r. 68, K14–K16). | - |


## Sigurnosni testovi

- **S1** provjerava da bivši vlasnik nakon prijenosa vlasništva ne može povezati registar ni vratiti vlasništvo. Oba poziva padaju s `Nisi vlasnik`, registar ostaje nepostavljen i ovlasti pripadaju novom vlasniku.
- **S2** provjerava da izdani PNP ne može prijeći na drugu adresu kroz `transfer` ili `transferFrom`. Oba poziva padaju s `Prijenos tokena nije dopusten`, a salda i ukupna ponuda ostaju jednaki.

Iz mape `hardhat`, naredba `npx hardhat test` pokreće cijeli skup. Hardhat je prijavio **20 prolaznih testova**, 18 iz Vježbe 4 i dva nova. `npm run lint` također je prošao.

## Čitanje pohrane ugovora

Naredba `npx hardhat run scripts/tajne.js` lokalno objavi novi token i očita šest slotova preko `ethers.provider.getStorage`. Skripta ispisuje i `owner()` za usporedbu. [Skripta tajne.js](../hardhat/scripts/tajne.js)

| Slot | Varijabla | Očitana vrijednost |
|---|---|---|
| 0 | `_balances` | Bazni slot za mapu salda s nulom. |
| 1 | `_allowances` | Bazni slot za ugniježđenu mapu odobrenja s nulom. |
| 2 | `_totalSupply` | `0`, jer nakon objave još nije izdan PNP. |
| 3 | `_name` | `0x50726f6f664e6577732050726f6f66000000000000000000000000000000001e` dekodira se u `ProofNews Proof`. Završni bajt `0x1e` je dvostruka duljina od 15 bajtova. |
| 4 | `_symbol` | `0x504e500000000000000000000000000000000000000000000000000000000006` dekodira se u `PNP`. Završni bajt `0x06` je dvostruka duljina od 3 bajta. |
| 5 | `_owner` | `0x000000000000000000000000f39fd6e51aad88f6f4ce6ab8827279cfffb92266`. Zadnjih 20 bajtova odgovara adresi koju vraća `owner()`. |

`_owner` je označen kao `private` u `Ownable.sol` (r. 21), a njegova se vrijednost ipak može pročitati iz pohrane bez poziva gettera. Zato lozinke, kodovi za popust i osobni podaci ne pripadaju u ugovor čiju pohranu može pročitati svatko. [Vidljivost varijabli u Solidityju](https://docs.soliditylang.org/en/v0.8.24/contracts.html#state-variable-visibility), [raspored pohrane u Solidityju](https://docs.soliditylang.org/en/v0.8.24/internals/layout_in_storage.html)
