# Azure Ascension · 14. 12. 2026

## Výchozí stav

- `C:\Dev\Freelance\ForgeWoW`, `main...origin/main [ahead 22]`. Čistý pracovní strom. HEAD i `nightfall-obsidian-empire-checkpoint-2026-12-14^{}` byly `8250d7015cdd92e94b77fb1956e7aacadf6fda3e`. `725ef15` je předek přes `fbe211a`. Remote `origin` ukazuje na osobní GitHub `zdenekdejcmar/FORGE`.
- Start 21:38 CET. Místní projekt používá React/Vite, Fastify, PostgreSQL/Drizzle a pnpm. Historická cloudová větev se nepřevzala.
- Konfigurace API, migrátoru a doctoru používá prioritu prostředí procesu, `apps/api/.env`, kořenový `.env`. QA kontejner běží samostatně na loopback portu 15432. QA příkazy používají `FORGE_QA_DATABASE_URL`, vypnuté osobní soubory prostředí a syntetický JWT klíč.
- První `pnpm run doctor` skončil 1, PostgreSQL byl zastavený. Po startu existujícího kontejneru `forge-postgres` skončil 0. Konfigurace odpovídá očekávanému místnímu Compose a databázi `forge`. První `pnpm test` skončil 1 kvůli chybějícímu QA URL. Staré schéma 001–013 a syntetický seed byly potom aplikovány výhradně v QA.
- V osobní databázi odpovídají jménu ASIRU dva profily. Audit nenašel aktivní Obsidian éru s předaným historickým startem 8. 12. Aktivace a případná změna zobrazeného jména jsou proto volbou přihlášeného vlastníka. Historické datum se čte z uložené éry nebo fáze.

## Mapa auditu

| Oblast | Existující zdroj a chování | Azure změna a QA scénář |
| --- | --- | --- |
| Účet a postava | `/auth`, `/character`, `/character/eras`, `campaign_settings`. Éry s historií a jedna samostatná fáze kampaně. | Transakční přechod pod zámkem vlastníka. Souběžné potvrzení, zachované ID, původní data a hranice pražského dne. |
| Dashboard | `DashboardPage`, `DailyJourney`, `DashboardHunt`, `WarriorSummary`, `MysticTracker`, shell s Domů, mobilním menu a Ctrl+K. | Azure motiv využívá stávající licencovanou ilustraci FORGE `dragon-wallpaper.jpg` a barevné tokeny. Aktuální XP, rekordy, questy a stav kapitoly. Projít desktop 1440 a mobil 375. |
| Odměny | `quests/routes.ts` ukládá quest completion a quest XP atomicky. Při navázaném férovém protivníkovi nastane i jeho jednorázová samostatná odměna za překážku. `daily/routes.ts` odměňuje uzavření dne odděleně od uložení check-inu. | Existující pravidla odměn se ověřují souběhem a reloadem. |
| Daily Hunt | `/private/hunt` a `/private/encounters`, samostatné ranní a večerní revize. Encounter ukládá stav kroků a finále pod řádkovým zámkem. Navázaný quest vlastní XP. Samostatný boss může být odměněn jednou podle zvolené obtížnosti. | Regresní scénáře ranní a večerní revize, souběžné finále, nulové další XP u navázaného questu. |
| Síla a Mystic | `warrior_performances`, `warrior_records`, `mystic_periods`, `mystic_milestones`. Silové rekordy žijí odděleně od deníku arény. Skrytý tracker se načítá až po otevření. | Dřívější rekord lze doplnit výslovně u chybějící disciplíny. Pryč od účtu se soukromá zobrazení uvolňují. |
| Sovereign | `realm_entries` a přihlášený `/private/realms/sovereign/entries`. Existující oddělená historie příjmů, výdajů a rozpočtů v CZK/EUR/USD. | Treasury v téže aréně. Částka je v haléřích, checkpoint má řez na konci dne. Soukromé CRUD, nové checkpointy, stav ověření, plán a fond bez vlivu na odhad, explicitní export. Starý deník se otevře samostatně v aréně. |
| Career a Chronicle | `developer/output` v `realm_entries`, `careerSkills` a jedna `/chronicle`. Existující kompetence programování, testování, API a automatizace. | Profesní milník se stavem, kompetencí a dalším krokem. Kronika odkazuje na původní záznam a vedle data události ukazuje čas uložení, pokud je známý. |
| Integrace | `/hearthstone/featured-card` a serverový adaptér cachují token i poslední platnou kartu. YouTube má dvě OAuth pozice, kanály a snapshoty v `connected-realms`. Vyhledání modulu GitHub importu v aplikacích a balíčcích nemělo shodu. | Blizzard 14. 12. 2026 v 21:47 CET v osobním serveru vrátil OAuth 200, Game Data 200, route 200, `blizzard/fresh`. Přihlášení bylo jednorázové v paměti. YouTube bez nového live připojení. GitHub import ponechán v roadmapě. |

## Kontrola dat

Vlastní archiv PostgreSQL ve formátu custom je v ignorované lokální cestě `.tmp/azure-postgres-backup/`. Obnovení pomocí `pg_restore --exit-on-error --single-transaction` proti novému PostgreSQL 16 kontejneru bez sítě skončilo 0. Obnovené kontrolní tabulky `users` a `xp_transactions` existují. Osobní údaje, záloha a browser výstupy nejsou součástí review.

Azure mění existující záznamy kampaně a ér až při potvrzení v aplikaci. Treasury migrace 014 přidává pouze prázdnou tabulku. První upgrade QA z 013 i opakované spuštění vyšly s kódem 0. Smazaný Treasury záznam zanechá v DB identifikátor požadavku, revizi a čas založení. Obsah a částky se odstraní a opakovaný POST jej neobnoví.

Migrace 015 přidává ke stávajícím záznamům arén čas uložení a příznak smazání. Historické záznamy mají čas uložení prázdný, nové dostanou čas vzniku. Při smazání deníková položka ztratí název, skutečné datum i obsah. Identifikátor zamezí obnovení položky starým požadavkem. Migrace se ověřily na upgradu i na nové QA databázi.

Obě migrace 014 a 015 byly aplikovány na osobní Compose PostgreSQL. Před změnou se shodovaly kontrolní součty 17 tabulek mezi osobní a obnovenou databází. Po obou migracích se shodovaly stejné součty původních údajů, včetně postav, questů, ledgeru, výbavy, ér, Mystic, Warrior, check-inů a Daily Hunt. Schéma a Git mají oddělené stavy. Vrácení zdrojového kódu změny databáze nevrátí. Obnovovací kontejner je zastavený.

## Dokončený rozsah

- **P0.** Azure motiv a jednorázový přechod s náhledem v Nastavení kampaně na Domů. Starší éra se uzavře k 14. 12. 2026 a původní začátek zůstane čitelný v Obsidian Legacy. Volbu zobrazit ASIRU lze zapnout při potvrzení. Dashboard ukazuje jméno, The Gnostic, skutečné XP a úroveň z ledgeru, místní kalendářní den, hlavní misi, silové rekordy a poslední questy. Silový záznam bez známého data lze doplnit z detailu disciplíny, pokud disciplína dosud nemá výkon.
- **P1.** Sovereign Treasury má ruční checkpoint, příjem, výdaj, plán a fond. Checkpoint je stav ke konci uvedeného dne v Praze. Nejnovější checkpoint a následné zaznamenané pohyby určují evidovaný odhad. Vlastní ověření částky a stav úplnosti evidence mají různý význam. Plány ani fondy nemění výpočet. Přehled se načte po odhalení v soukromé aréně. Export Treasury vyžaduje samostatné stažení na této obrazovce.
- **P1.** Warrior eviduje trénink i jednotlivé cviky. Váha, série a opakování mohou být prázdné. Trénink nevytváří silový rekord. Deník Mystic podporuje výslovný zápis, úpravu a smazání soukromé reflexe. Developer doplňuje existující strom o záznam aktivity s vlastním či čekajícím stavem a bez externí verifikace. Osobní milník lze uložit v Discipline a dohledat v kronice. Žádný z těchto zápisů nepřiděluje XP.
- **P2.** V Azure přibylo statické modré světlo hero. Zvuk, herní odměny a živý Blizzard adaptér používají stávající implementaci. Sezónní harmonogram zůstává dříve datovaný redakční obsah. Osobní import historických profesních, finančních, tréninkových a citlivých záznamů se neprovedl. Původní účet lze zvolit přihlášením.

## Ruční QA

1. Přihlas se do syntetického účtu na odděleném webu QA. Na Domů rozbal **Přejít do Azure Dragon** a přečti si dopad. Potvrď přechod a obnov stránku. Zkontroluj aktivní kapitolu, Obsidian Legacy, shodné XP a historii ér. Historický silový rekord zkus přidat pouze v disciplíně bez výkonů.
2. Dokonči ručně zvolený quest a obnov stránku. Ověř v kronice dokončený quest a jeho transakci XP. Projdi klávesnicí Domů, Ctrl+K, mobilní menu a ovládání zvuku.
3. Vstup do **Sovereign Treasury**, odhal deník a ulož syntetický checkpoint. Přidej následný výdaj, uprav jej, smaž a obnov stránku. Ověř změnu odhadu i skrytí po reloadu. Přepnutí účtu nesmí zobrazit doklady předchozího vlastníka.
4. V aréně Warrior zapiš technický cvik bez sérií a opakování. V Developer zapiš profesní milník se stavem čeká a otevři jej přes Kroniku. Při ověřování soukromí používej výhradně syntetickou poznámku Mystic.

## Výsledky ověření

| Kontrola | Výsledek |
| --- | --- |
| Baseline `pnpm test` na schématu 013 po nastavení QA | 0, celkem 81 testů. Domain 14, web 13, API 54. |
| Finální lint, typecheck, build a `git diff --check` | 0. Vite upozorňuje na dva chunky nad 500 kB. |
| Finální deterministické a integrační ověření | Domain 14 a web 13 prošly. API prošlo 57 testů se dvěma workery v izolované PostgreSQL. Tabulka 014 i sloupce 015 prošly opakováním aplikace. |
| Chromium, celá sada | 1, 27 prošlo, 2 volitelné byly přeskočeny. Starší scénář obnovy ranního konceptu Daily Hunt nedokončil automatické uložení po reloadu. Přeskočené scénáře vyžadují zvláštní audio fixture nebo přepínač pro starý vizuální audit. |
| Chromium, Azure a Treasury | Průchody na 1440 a 375 px prošly. Ověřen je login, změna éry, quest a XP po reloadu, výchozí skrytí financí, CRUD, přepnutí účtu, zvuk, mobilní menu a dialog. Syntetické screenshoty jsou v ignorovaném `test-results/forge-azure-screens/`. |
| Osobní runtime | `pnpm run doctor` 0. Web 5173 a API 3001 vracejí 200, anonymní Treasury 401. |

První široký Playwright běh skončil s 25 průchody, dvěma přeskočeními a třemi chybami. Dvě chyby Azure vedly k opravě zarovnání dashboardu a upřesnění průchodu přes dva syntetické účty. Starší Daily Hunt scénář jednou při samostatné diagnostice potvrdil HTTP 200 po uložení a 409 při staré revizi, pak vypršel celý test. Širší běh se zastavil u čekání na potvrzený autosave. Ukládání oddělených ranních a večerních revizí, konkurence odměn a boss encounter prošly v integračních a dalších browser scénářích. Produkční logiku autosave jsme v tomto sprintu neměnili.

Při prvním opakování `pnpm test` způsobilo diagnostické `NODE_ENV=production` čtyři nefunkční webové testy s `act()`. Po odstranění přepínače prošlo 84 testů. Další souběžný běh s Chromium a buildem narazil na limit 5 sekund u existujícího integračního scénáře check-inu. Samostatný API běh se dvěma workery ověřil i rozšířený Azure scénář se skutečným XP, vybaveným titulem a již běžícím Mystic obdobím. Mezi příkazy zůstává upozornění ovladače PostgreSQL na souběžná čtení v existující transakci exportu.

## Stav Git a návaznost

Výchozí HEAD stabilizace byl `8250d7015cdd92e94b77fb1956e7aacadf6fda3e`. Lokální checkpoint má schvalovaný název `azure-ascension-checkpoint-2026-12-14`. Po jeho vytvoření získáš přesný commit příkazem `git rev-list -n 1 azure-ascension-checkpoint-2026-12-14`.

Resume prompt

> Pokračuj v `C:\Dev\Freelance\ForgeWoW` na `main`. Ověř `git status --short --branch`, HEAD a tag `azure-ascension-checkpoint-2026-12-14`. Osobní PostgreSQL má migrace 014 a 015. Vlastníkem potvrzený profil Rockstar / Gnostik už je v Azure Dragon. Začátek Obsidian Legacy byl v původních datech neznámý a jeho konec je 14. 12. 2026. Finální QA ověřila zachování XP, výbavy a historie, izolaci Treasury a ochranu před opakováním stejného požadavku. Pro regresní testy nastav oddělené `FORGE_QA_DATABASE_URL`. Pokud checkpoint dosud nevznikl, vytvoř po schválení lokální commit a tag a ověř jejich shodu. Push a deployment jsou mimo rozsah.

## Finální stabilizace

- **Daily Hunt.** Starší scénář obnovy ranního konceptu prošel dvakrát v izolované kopii commitu `8250d70` a dvakrát nad pracovní změnou Azure. Oba běhy použily Chromium s jedním workerem a stejnou oddělenou QA databázi se syntetickými účty. Scénář v obou verzích obnovil koncept po reloadu, uložil průběh a ochránil novější revizi serveru. Porovnání změn našlo stejnou logiku autosave, jeho požadavek API i původní test. Dřívější chybu nelze označit za prokázanou regresi Azure.
- **Identita.** Osobní databáze byla pro srovnání otevřena v transakci pouze pro čtení. Dva stejnojmenné profily patří různým účtům. Jeden má aktivní Obsidian Dragon, vyšší XP, vybavení a novější aktivitu. Druhý má starší průběh a vlastní zrození. Přechod vyžaduje potvrzení konkrétní postavy. Osobní identifikátory a hodnoty patří do soukromé konverzace s vlastníkem.
- **Treasury a opakovaný import.** Treasury má ruční zadávání a export. Rozhraní nemá hromadný import. Databáze umožňuje uložit jeden záznam na vlastníka a identifikátor požadavku. Syntetický scénář ověřuje souběžné opakování, zákaz obnovení smazané položky, přístup jiného účtu, hlavičku `no-store` a vyloučení finančních hodnot z obecného exportu. Stávající inicializace osobního katalogu má samostatný test opakování bez přepsání úprav. Shodné ruční položky s novými identifikátory se považují za nové položky.
- **Osobní přechod.** Po potvrzení vlastníka aplikace přesunula Rockstar / Gnostik do Azure Dragon od 14. 12. 2026. Obsidian Legacy zůstal původní záznam se stejným obsahem a novým datem ukončení. Původní datum začátku v databázi chybělo. Srovnání s obnovou zálohy i kontroly před a po přechodu potvrdily zachování postav, XP, výbavy a historie. U druhého účtu souhlasily i stav kampaně a seznam ér. První kontrolní skript vrátil neshodu při porovnání serializovaných odpovědí. Strukturální porovnání následně potvrdilo shodu hodnot, HTTP 200 při opakovaném požadavku a zachování počtu ér i XP.
- **Finální běh.** Prošlo 8 vybraných scénářů Playwright včetně starší obnovy Daily Hunt, Treasury při šířkách 1440 a 375 px a Nightfall bosse. `pnpm test` prošel s 84 testy. Lint, typecheck, build i `git diff --check` vrátily 0. Změny jsou připravené ke schválení lokálního commitu a checkpointu.
