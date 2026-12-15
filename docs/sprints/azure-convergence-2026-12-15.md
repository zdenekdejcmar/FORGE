# Azure Convergence · pracovní checkpoint

## Výchozí stav

- Základ je commit `3c57853` s tagem `azure-ascension-checkpoint-2026-12-14`. Při startu byly rozpracované odkazy mezi mapou, arénou, questy a střety, včetně společného zobrazení postupu. Změny byly zahrnuty do první vlny po kontrole a browser testu.
- QA běží proti vyhrazenému lokálnímu PostgreSQL na portu 15432 s explicitním `FORGE_QA_DATABASE_URL`. Osobní databáze byla mimo tento sprint. Detaily dřívější ověřené obnovy osobní zálohy jsou v [Azure Ascension](azure-ascension-2026-12-14.md).

## Stabilizační vlna

- Zápisy questu, který už má dokončení, chrání původní arénu, stav a odměnu. Dokončení a opuštění se řadí pod zámkem questu. Daily Hunt ověřuje navázané večerní dokončení proti skutečné události questu. Datum a výše odměny se čtou z existujících zdrojových záznamů.
- Vlastnické filtry chrání postup arény, odměnu atributu a aktuální zrození. Vytvoření zrození a ledgerový zápis jsou atomické. Vlastníci osobních konektorů se porovnávají přesně podle přihlašovací adresy. Produkční API vyžaduje podpisový klíč a používá seznam CORS originů. `FORGE_WEB_ORIGINS` přijímá seznam úplných originů oddělených čárkou. Výchozí naslouchání API je na loopbacku.
- Mapa propojuje existující arény s questy a střety. Agreguje XP, dokončení, doložené milníky a aktivní kampaně. Komnata kampaní ukládá cíle, kapitoly, plánované termíny, odkazy na questy a potvrzenou evidenci. Citadela odkazuje na tentýž inventář a síň trofejí. Inventář zobrazuje původ a čas odměny, síň trofejí čte doložená první vítězství, kampaně a rekordy.
- Výchozí portrét je 2D a 3D se otevírá volbou uživatele. Ctrl+K respektuje vstupní pole a skládání textu. Celková hlasitost se kombinuje s hudbou, efekty a samostatným nastavením lokální sirény. Vybrané trasy se načítají samostatně.
- Obecný export používá výslovný seznam polí i u dokončení a silových záznamů. Soukromý export kampaní čte přes potvrzené rozhraní. Syntetický seed vyžaduje vyhrazený QA cíl a stávající heslo nepřepisuje.

## Ověření a návrat

- Upgrade a druhé spuštění migrací `016-campaign-projects` a `017-connected-sync-attempts` prošly na izolované PostgreSQL. Osobní schéma zůstává na dříve zaznamenaném checkpointu.
- Prošlo 60 API testů při omezeném počtu workerů, 14 doménových a 13 webových testů. Souběžné zatížení prvního běhu překročilo pětisekundový timeout ve starších případech. Samostatný opakovaný běh prošel. Původní browser scénář zrození očekával záznam jiného účtu a byl upraven na očekávání prázdného zrození pro nový účet.
- Funkční průchod kampaní, filtrovanými questy, klávesnicí, ochranou soukromí a mapou je v `e2e/world-map.spec.ts`. Screenshoty v `test-results/living-kingdom-full/` používají syntetická data.
- Lokální tag `azure-convergence-foundation-2026-12-15` ukazuje na stabilizační commit. Pro přesné SHA použij `git rev-list -n 1 azure-convergence-foundation-2026-12-15`.

## Navázání

- Navazující vlna rozšířila Career Skill Tree v Observatoři talentů, přidala pokročilé typy questů, atomické založení postavy a allowlistovaný souhrn kampaní na Domů. Migrace 018 a 019 prošly na novém demoprofilu i opakovaným upgradem QA. Úplná evidence checkpointu a resume prompt jsou ve [finálním reportu](../AZURE_CONVERGENCE_LIVING_KINGDOM.md).

> Pracuj v `C:\Dev\Freelance\ForgeWoW`. Ověř `main` a konečný lokální tag `azure-convergence-living-kingdom-2026-12-15`. Testy a případný seed spusť proti ověřenému `FORGE_QA_DATABASE_URL`. Zachovej jednu historii postupu a stávající XP ledger. Před veřejnou alphou vyřeš odvolatelné relace, mazání účtu a samostatnou instanci.
