# AZURE CONVERGENCE — THE LIVING KINGDOM

15. prosince 2026 · lokální vývojový checkpoint

## Herní smyčka

Na Domů hráč vidí aktuální éru, úroveň a XP z ledgeru, denní misi, záznamy síly a poslední získanou výbavu. Z mapy otevře arénu nebo její questy. Quest může vyplnit ručně nebo ze šablony a použít ho v ranním Daily Hunt. Dokončení zapíše questovou událost a XP v jedné transakci. Večerní výsledek má vlastní revizi. Doložený quest lze použít také ke splnění kapitoly nebo rozvoji talentu. Inventář zobrazuje získané předměty, jejich původ a odkaz na výsledek. Síň trofejí a kronika poskytují historii.

| Oblast | Dodaný rozsah | Navazující práce |
| --- | --- | --- |
| Mapa a Citadela | Šest původních oblastí, přímá navigace, skutečné XP, úrovně, aktivní a dokončené questy, otevřené střety, doložené milníky a počty kampaní. Citadela přidává vstupy ke kampaním a talentům. | Pozdější volitelná správa mapování dalších arén. |
| Questy a kampaně | Nové typy, očekávaný výsledek, termín a ruční šablony. Kapitoly mají vlastní podmínky, návazné questy a doklady. Termín je plánovací údaj. Potvrzení poslední doložené kapitoly uzavře kampaň a zobrazí vlastní závěrečnou odměnu. | Editace plánu a výslovná oprava historie uzavřených kapitol. |
| Talenty | Šest větví, vlastní definice, zachovaná profesní evidence, doložené záznamy a odkazy na skutečně dokončené questy. Jeden potvrzený doklad znamená jedno talentové XP. Stupně 1, 2 a 3 vyžadují 1, 3 a 6 dokladů a splněné předpoklady. | Opravy uložených dokladů, více konfigurovatelných předpokladů a provázání s dalšími deníky. |
| Odměny a trofeje | Historie zdrojových událostí určující čas získání, původ a odkaz. Zachované rarity, sloty, Strážce výhně a Kovaný štít. Trofeje za první doložený Hunt, kampaň a silový rekord mají skutečný podklad. | Další pravidla pro kreativní, profesní a sezónní milníky a nové originální legendární předměty. |
| Postava a atmosféra | Výchozí 2D portrét, volitelné 3D, stávající historie ér, původní ilustrace, celková hlasitost a nezávislé nastavení hudby, efektů a sirény. Deterministický Game Master používá počty uložených záměrů a výsledků a potvrzený stav kampaně. | Historické porovnání 2D podob, další vrstvy s definovanými assety a volitelný autorizovaný provider pro omezené vstupy Game Mastera. |
| Přehled a ovládání | Aktivní kampaně a nejnovější odměna na Domů, trvalé Strength Records, odkazy z mapy a Citadely, Ctrl+K mimo vstupní pole a mobilní alternativy. | Projít fyzická mobilní zařízení a ruční měření kontrastu a přístupnosti na celé aplikaci. |
| Observatoř integrací | Stav, poslední úspěch a pokus potvrzený serverem pro připojené sociální služby, stáří a dostupné metriky. Existující Blizzard panely a skutečný refresh zůstávají dostupné. | GitHub adaptér čeká na návrh konkrétního rozsahu oprávnění a autorizaci. Živý přístup k osobním konektorům se v této etapě neověřoval. |

## Kořenové příčiny a kontrola dat

- Postup arény a aktuální zrození používaly příliš široké čtení. Odměna atributu neověřovala vlastníka postavy. Čtení i související agregace nyní respektují vlastníka. Založení postavy a atributů i zápis zrození s ledgerem jsou atomické.
- Přímý zápis stavu questu obcházel ledger a souběžné opuštění mohlo přepsat dokončení. Rozhodnutí se serializují pod zámkem. Přiřazené questy v kampani, talentech a Daily Hunt se ověřují proti uloženému dokončení. Starší nesrovnalosti zůstávají k případnému samostatnému auditu.
- Produkční API vyžaduje explicitní podpisový klíč a používá předepsaný seznam webových originů. Předvolený bind je loopback. Adresa vlastníka osobních konektorů musí odpovídat přihlašovací adrese včetně velikosti písmen. Soukromé cesty vracejí `no-store`, obecný export používá povolená pole a explicitní soukromý export zahrnuje podklady kampaní a talentů.
- Migrace 016 přidává dlouhodobé kampaně, 017 čas pokusu o synchronizaci, 018 talentové definice a doklady a 019 rozšiřuje seznam typů questů. Upgrade a opakování prošly na vyhrazeném PostgreSQL. Čistá instalace prošla při založení samostatné QA databáze demoprofilu. Osobní databáze, stávající obsah a účet se během této práce neměnily. Historii ověřené osobní zálohy popisuje [Azure Ascension](sprints/azure-ascension-2026-12-14.md).
- Syntetický profil Elara QA se vytváří výslovným seedem s `FORGE_QA_DATABASE_URL` v samostatné databázi. Po opakování i obnově custom archivu do další QA databáze souhlasily kontrolní počty účtu, postavy, questů, dokončení a ledgeru. Demoprofil i jeho známé testovací přihlášení jsou určené výhradně pro izolované QA.

## Ověření

| Kontrola | Výsledek |
| --- | --- |
| Statické kontroly | Lint, typecheck, produkční build a kontrola diffu prošly. |
| Balíčkové testy | 14 doménových, 13 webových a 61 API testů prošlo. API běželo na PostgreSQL QA se dvěma workery a dvacetisekundovým limitem na test. |
| Funkční Chromium | Široký běh měl 27 průchodů, 2 chyby a 2 přeskočené volitelné případy. Cílené opakování ověřilo oba předtím neúspěšné scénáře. |
| Vizuální Chromium | Samostatná vizuální matice prošla a vytvořila 51 snímků při pěti rozlišeních. Volitelný test externě instalovaných MP3 a Ogg zůstal přeskočený kvůli chybějící volitelné fixture. |
| Data | Upgrade a opakování 016–019, čistá demo instalace, opakovaný seed a obnovení demo archivu prošly. |

K průchodům v Chromium patří mapa, questy filtrované podle arény, kampaně, talentové doklady, obnovení Daily Hunt, 2D a ručně zapnutý 3D režim, zvuk, Treasury a přepnutí účtu. První široké spuštění zachytilo staré očekávání zrození cizího účtu. Opravený scénář potvrzuje prázdný stav nového účtu. Další průchody odhalily nežádoucí požadavek Domů na soukromou cestu kampaní, kolizi dostupných názvů titulu a dočasnou chybu při zátěži v mobilním onboardingu. Souhrn kampaní má vyhrazený seznam polí, odkaz poslední odměny má vlastní popis a opakovaný mobilní onboarding prošel. Při chybě připojení v Daily Hunt zůstal rozepsaný záměr dostupný lokálně. Izolované opakování obnovilo koncept, potvrdilo jeho uložení a ochránilo novější serverovou revizi.

### Výkon

Produkční build naměřil před rozdělením tras 515,55 kB vstupního JavaScriptu a 159,91 kB po gzipu. Finální změny naměřily 458,73 kB a 144,52 kB po gzipu. Volitelný 3D chunk má přibližně 568 kB a Vite pro něj dál vypisuje upozornění. Přehled XP arén používá jeden seskupený dotaz místo dotazu pro každou arénu. Produkční latence ani výkon na fyzických mobilních zařízeních nebyly měřeny.

Syntetické screenshoty desktopu a mobilu vznikají mimo Git v `test-results/living-kingdom-final-targeted/`, `test-results/living-kingdom-final-visual/` a `test-results/living-kingdom-final/`. Zálohy, logy a testovací konfigurace zůstávají v ignorovaných lokálních umístěních.

### Kontrola zbývajících rizik

- Vlastnické scénáře ověřují dva syntetické účty, souběžné založení postavy, jednorázový questový zápis a opakování potvrzení kapitoly a talentového dokladu. Soukromé záznamy kampaní a talentů zůstávají mimo obecný přehled a export. Rozšíření přenositelnosti má pokrýt i střety, týdenní raidy, vlastní achievementy a bezpečná metadata integrací. Treasury má vlastní explicitní export.
- Starší quest se stavem dokončeno bez odpovídající události může v seznamu vypadat jako splněný. Server stále vyžaduje doložené dokončení. V první verzi kampaně lze potvrzený výsledek číst a exportovat, běžné rozhraní zatím nemá opravy uzavřené historie ani plánů.
- PostgreSQL ovladač vypisuje upozornění na paralelní čtení v existující exportní transakci. Aktualizaci ovladače je potřeba ověřit s exporty. Obecné ruční události atributů a zrození mají pro veřejný provoz samostatnou revizi pravidel a opakování požadavků.
- Vizuální a hráčská kontrola se zaměřila na čitelnost na 375 px, návrat Domů, filtrování questů a obnovu stavu. Klávesnicový scénář ověřil otevření mapové oblasti a respektování psaní ve formuláři. Oddělené audity prošly také vlastnictví, původ odměn a existující obsluhu zvuku.

## Roadmapa Public Alpha

1. **Uzavřený webový pilot.** Využít existující registraci, onboarding s první postavou, arénou a questem, Daily Hunt, odměny a soukromý export. Na samostatné instanci doplnit pozvánky nebo ověření e-mailu, bezpečnou obnovu přístupu, omezení přihlašování, odvolatelné relace a smazání účtu s potvrzením. Odstranění musí pokrýt PostgreSQL, poskytovatele, klientské lokální úložiště a retenční politiku záloh. Web potřebuje vlastní databázi, tajné klíče, povolené originy a účet služeb. [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) · [OWASP HTML5 Security](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)
2. **Android.** Po webovém pilotu ověřit instalovatelnou variantu, mobilní OAuth návraty, sdílení a export, přístupnost a výkon na fyzickém zařízení. Distribuci ověřit v uzavřeném testovacím kanálu Google Play se samostatnou sadou release podpisů, účtů a testovacích dat. [Google Play Closed Testing](https://google.play/business/closed-testing/)
3. **iOS.** Nejprve ověřit web v mobilním Safari. Případná nativní distribuce vyžaduje rozhodnutí o balení, podepsaný sestavovací proces, kontrolu přihlašování a smazání účtu, oprávnění k assetům a testy na zařízení. Pro pozvánkové sestavy použít TestFlight. [Apple TestFlight](https://developer.apple.com/testflight/) · [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
4. **Obsah, práva a bezpečnostní brány.** Pro distribuovaný build evidovat původ, oprávnění k distribuci a případnou atribuci u každé ilustrace, ikony, fontu, zvuku, značky a dat třetích stran. Přístup k API nedává distribuční licenci na hudbu nebo herní artwork. Veřejný build potřebuje originální identitu FORGE, oddělené lokální importy a kontrolu podmínek jednotlivých poskytovatelů. Před pilotem otestovat izolaci účtů napříč moduly, obnovu záloh, exporty, bezpečné ukončení relací, odolnost proti opakování zápisů a únikům přihlašovacích údajů. [Manifest assetů](ASSET_LICENSES.md)

Veřejný deployment nebyl součástí tohoto checkpointu.

## Git a resume

- Výchozí Azure checkpoint `3c57853` · `azure-ascension-checkpoint-2026-12-14`.
- První vlna `cb3c65e` · `azure-convergence-foundation-2026-12-15`.
- Závěrečný checkpoint `azure-convergence-living-kingdom-2026-12-15`. Jeho přesný commit vrátí `git rev-list -n 1 azure-convergence-living-kingdom-2026-12-15`.

> Pokračuj v `C:\Dev\Freelance\ForgeWoW` z lokálního tagu `azure-convergence-living-kingdom-2026-12-15`. Zkontroluj `git status --short --branch` a [pracovní checkpoint](sprints/azure-convergence-2026-12-15.md). V QA jsou ověřené migrace 016–019. Před případnou osobní migrací ověř cílový server a obnovitelnost aktuální zálohy. Pro další testy používej pouze `FORGE_QA_DATABASE_URL`. Navazuj bezpečnostními branami uzavřené alphy, opravami potvrzené historie nebo autorizovaným návrhem GitHub adaptéru. Zachovej existující XP ledger a explicitní správu soukromí.
