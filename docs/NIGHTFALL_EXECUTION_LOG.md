# NIGHTFALL PROTOCOL

## 14. prosince 2026

Nightfall navazuje na `725ef15` (`ascension-of-the-dragon-checkpoint-2026-12-13`). Kontrola našla jediný worktree, rozpracované Phase II změny a původní lokální checkpoint. Práce agentů zůstala v repozitáři a byla začleněna průběžně.

| Oblast | Výsledek |
| --- | --- |
| Daily Hunt | Serverový čas potvrzení, historie a výběr dne, omezený přehled pro dashboard, původní revize a ochrana souběhu. Migrace 010 nechává čas starších revizí prázdný. |
| Střety | Fáze, samostatné podmínky, trvalý postup, symbolická odolnost, potvrzené vítězství a zápis do kroniky. První vítězství odemkne Pečeť poraženého bosse. Migrace 011 přidává tabulku střetů a unikátní omezení v existujícím XP ledgeru. |
| Výbava a trofeje | Pečeť vychází ze skutečného uloženého vítězství, v 3D i 2D se zobrazuje podle nasazeného slotu. Síň trofejí čerpá z reálných silových rekordů, inventáře, ér a poražených bossů. |
| Týdenní raid | Více fází, vlastní questy, přesunutí se zachováním postupu, dokončení a archivace. Migrace 012 zachovává původní týdenní záznamy. XP navázané aktivity přiděluje questový ledger. |
| Postava | Původní procedurální model s detailnějšími materiály, animovaným pláštěm, třemi účesy, kamerou na obličej, čtyřmi profily a opt-in 3D na dashboardu. Ořez referencí zůstává lokální. Přesná osobní podoba vyžaduje referenční fotografie. |
| Hudba | Hudební knihovna s metadaty, oblíbenými, náhledem a přiřazením k lokaci. Sedm plných MP3 Scott Buckley, CC BY 4.0, je na zařízení mimo Git. Přehled zdrojů je v [MUSIC_CHAMBER.md](MUSIC_CHAMBER.md). |
| Rockstar | Instagram profil a náhledy z povolených CDN, volitelné metriky obsahu, samostatný živý náhled, čitelné stáří uloženého snímku, Discord změny a vrchol ze snapshotů. |
| Mapa | Šest skutečných arén, XP a agregované aktivní questy a střety, vstup do arény a vzhled citadely podle odemčené a nasazené pečeti. |
| Bestiář | 18 zachovaných a 16 nových ilustrovaných archetypů. Rozšířené filtrování a vlastní znovupoužitelné lokální předlohy protivníků. |

Pro předmigrační ochranu osobní PostgreSQL byl vytvořen a v izolaci obnoven dump `forge-35a8302fb573.dump`. Při práci se používala databáze `forge_ascension_qa` na loopback portu přiděleném Dockerem.

## Závěrečný pracovní celek

Commit `fbe211a` ukládá integrovanou práci od Phase II. Druhý commit připojuje vlastní achievementy k uloženým výhrám, dokončeným questům a silovým rekordům. Migrace 013 drží první potvrzení a archivaci bez zápisu vlastních odměn do XP ledgeru. Součástí celku jsou také opravená očekávání Chromium pro nový soukromý přehled a přesný výběr tlačítka hudební knihovny.

Celkem prošlo 81 automatizovaných testů a 28 Chromium scénářů včetně vizuální matice. Po odloženém načítání mapy a trofejí prošly znovu tři cílené scénáře. Živé čtení všech šesti integrací a následná kontrola obsahu Rockstaru proběhly samostatně.

Po migracích 010–013 byl osobní API restartován na původním loopback portu. Obnova závěrečné zálohy `forge-9b531d3f7606.dump` potvrdila shodu osobních záznamů a přítomnost všech čtyř migrací. Původní plány z 12. a 13. prosince mají stále revizi 2 a 1.

Pokračuj obsahovou expanzí bestiáře, modulární výbavy, společníků a vestavěných achievementů nad existujícími uloženými událostmi. Realistická osobní podoba, subjektivní akceptace assetů a rotace secretů vyžadují součinnost vlastníka. [NIGHTFALL_RELEASE_REPORT.md](NIGHTFALL_RELEASE_REPORT.md)
