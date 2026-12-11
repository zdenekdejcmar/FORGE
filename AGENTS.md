# FORGE

- Daily Hunt zapisuje ranní záměr a večerní skutečný výsledek do samostatných revizí. Odměnu za již existující quest vlastní questový ledger.
- Osobní katalog inicializuj výhradně explicitním příkazem proti ověřené databázi. Zajisti opakování bez přepsání úprav a bez přidělení XP.
- Originální, externí a uživatelsky importované assety mají vlastní pravidla v `docs/ASSET_LICENSES.md`. RED ALERT zůstává lokální a citlivý text se ukládá jen po výslovné volbě.

- Zachovej modulární monolit a stávající uživatelská data. Pracuj s malými aditivními migracemi a ověř je na izolované PostgreSQL.
- V produkčních datech a zdrojovém kódu používej výhradně osobní nebo syntetický obsah FORGE. Firemní data, secrets, zálohy, lokální audio a výsledky QA udržuj mimo Git.
- Použij `FORGE_QA_DATABASE_URL` pro testy. Seed pouze vyhrazené QA databáze. Pro osobní databázi nejdřív ověř cílový server a dostupnost obnovitelné zálohy.
- XP odvozuj z ledgeru. Při změnách odměn pokryj souběh, opakování požadavků a omezení vlastníka.
- Soukromé záznamy používej v explicitních přihlášených rozhraních bez mezipaměti. Obecné přehledy a exporty musí mít seznam povolených polí.
- Před commitem ověř diff, lint, typecheck, testy a build v rozsahu změny.
