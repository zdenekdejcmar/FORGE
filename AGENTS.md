# FORGE

- Zachovej modulární monolit a stávající uživatelská data. Pracuj s malými aditivními migracemi a ověř je na izolované PostgreSQL.
- V produkčních datech a zdrojovém kódu používej výhradně osobní nebo syntetický obsah FORGE. Firemní data, secrets, zálohy, lokální audio a výsledky QA udržuj mimo Git.
- Použij `FORGE_QA_DATABASE_URL` pro testy. Seed pouze vyhrazené QA databáze. Pro osobní databázi nejdřív ověř cílový server a dostupnost obnovitelné zálohy.
- XP odvozuj z ledgeru. Při změnách odměn pokryj souběh, opakování požadavků a omezení vlastníka.
- Soukromé záznamy používej v explicitních přihlášených rozhraních bez mezipaměti. Obecné přehledy a exporty musí mít seznam povolených polí.
- Před commitem ověř diff, lint, typecheck, testy a build v rozsahu změny.
