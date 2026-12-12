# FORGE · The Living Kingdom

12. prosince 2026 · výchozí `45726ff` · recovery `0274d04`

## I. Souhrn

Sprint navázal na Cinematic Soul. Recovery commit sjednotil rozpracované integrace, audio, Daily Hunt, společníky, obrazovou vrstvu, postavu a RED ALERT. Po recovery přibylo členění kroniky podle skutečných dnů a ér a odvozený postup odměn společníků. Aplikace běží na `http://localhost:5173`, API na `http://localhost:3001`.

## II. Co se změnilo při používání

| Oblast | Stav | Výsledek |
| --- | --- | --- |
| Celoobrazovková tapeta | COMPLETE | Nová ilustrovaná citadela, původní ilustrace všech šesti arén, obrazová vrstva viditelná pod vybranými panely, plynulý přechod a nastavení intenzity. |
| Character Chamber a náhrdelník | COMPLETE | Větší portrét, jemný pohyb a světlo, zapnutá výbava a detaily. Nasazený Strážce výhně vykresluje náhrdelník na límci. Po sundání vrstva zmizí. Portrét má náhradní stav při chybě načtení. |
| Další vrstvy výbavy a 3D | PARTIAL | Funkční vrstvy náhrdelníku, Kovaného štítu, aury, rámečku a společníka. Samostatné grafické díly přilby, rukavic, bot, pásu, ramen, zbraně a pláště čekají na konzistentní sadu. 3D potřebuje kompatibilní licencovaný rig a model. |
| Audio | COMPLETE | Volitelný vstup na dashboardu, skutečný start na uživatelské gesto, tichý vstup, hlasitost, adaptivní motiv, uzamčení skladby a samostatná knihovna. Původní aranže a místní import zůstaly dostupné. Subjektivní poslech je k ověření. |
| RED ALERT | COMPLETE | Pět kroků, přeskakování, ukončení, volitelný dechový průvodce a časovač. Soukromá poznámka je v rozevírací části a uloží se po výslovném kliknutí. Funkční i offline po načtení aplikace. |
| Bestiář a Encounter | PARTIAL | 18 stabilních archetypů, původní a nový atlas, vyhledávání, filtry, oblíbené položky a náhodný výběr. Navázaný quest ukazuje protivníka, podmínku a odměnu. Skutečné dokončení používá stávající XP ledger. Cíl 40–60 archetypů zůstává otevřený. |
| Společníci a odměny | PARTIAL | Čtyři originální společníci. Vybavení se ukládá serverově a zobrazuje v portrétu. Podmínky a data splnění vycházejí z dokončení questů a u Železného strážce i z rekordu. Širší katalog, reakce na poslední quest a samostatné vlastní achievementy zůstávají otevřené. |
| Mystic | COMPLETE | Sedm větších rytých emblémů. Dosavadní nastavení a historie zachovány. Soukromý čas má stejnou výchozí masku. |
| Rockstar | PARTIAL | Dvě ověřené identity, samostatné filtry, sčitatelné metriky a přehledy 7, 30 a 90 dní s porovnáním. Karta používá dostupné oficiální náhledy, metriky obsahu a retenci. Vlastní období a žebříček nad rámec načtených položek jsou otevřené. |
| Průvodce integracemi | COMPLETE | Připojené služby mají sbalený návod, stav spojení a poslední synchronizaci. Tři čitelné kroky k Instagramu a Discordu. Živý přístup čeká na vlastníka. |

## III. Progrese a kronika

Před potvrzením aditivní migrace bylo porovnáno všech 19 kontrolovaných tabulek. Záznamy postavy, XP, výbavy, dnešního Daily Hunt, Mystic a šifrovaných integrací se shodovaly. Ověřeno šest namapovaných arén, 65 šablon, vybavený Strážce výhně a rekordy 75, 100 a 150 kg. Migrace `009-living-kingdom` rozšiřuje existující omezení slotu o `companion` a proběhla opakovaně v QA.

Kronika používá zdrojové události a seskupuje je po dnech. Filtr éry bere hranice z éry vlastníka. Skutečný začátek datované éry se zobrazí v časové ose. Soukromé reflexe éry a deník mají oddělené rozhraní. Širší chronologie soukromých vítězství, vývojových checkpointů, osobních projektů a ručně potvrzených achievementů zůstává otevřená.

## IV. Živé integrace

| Služba | Stav | Ověření a zbývající krok |
| --- | --- | --- |
| Hearthstone | COMPLETE | Čerstvá karta z Blizzardu, HTTP 200. |
| World of Warcraft | COMPLETE | HTTP 200 a oficiální médium předmětu, kreatury i achievementu. Retail profil konkrétní postavy čeká na realm a jméno. |
| YouTube EN | COMPLETE | Ověřena živá identita, Data API, Analytics a oddělený refresh. Poslední uživatelská synchronizace 17:08:40. |
| YouTube CZ | COMPLETE | Ověřena živá identita, Data API, Analytics, samostatný filtr a oddělený refresh. Poslední uživatelská synchronizace 17:17:49. |
| Instagram | BLOCKED_USER_ACTION | Čtecí adaptér a průvodce. Potřebuje vlastní Meta aplikaci, profesionální profil, HTTPS callback a souhlas. |
| Discord | BLOCKED_USER_ACTION | Čtecí adaptér a průvodce. Potřebuje vlastní bot aplikaci a instalaci ve vlastním serveru. |

## V. Rockstar data

Kanály byly ověřeny odděleně živým dotazem. Uložené tokeny a snímky zůstaly zachované. Neveřejná analytika je v lokálním ignorovaném `.tmp/kingdom-live-audit.log`. Uložená data zobrazuje Rockstar a po další ruční synchronizaci se doplní nová dostupná pole.

## VI. Vizuální QA a licence

Chromium používalo výhradně syntetická data. V ignorované `.tmp/living-kingdom-visual` je 51 snímků před a 58 po v rozlišeních 1920 × 1080, 1440 × 900, 1280 × 800, 768 × 1024 a 375 × 812. `before` je archiv Cinematic Soul s jeho předvolbou, `after` používá výchozí ilustraci Living Kingdom. Pro tyto snímky je zapnutý Reduced Motion. Záznamy `adaptive-audio.webm` a `victory-preview.webm` ukazují ovládání zvuku a animovaný náhled. Fyzické zařízení a poslech konkrétní instalace zbývají k praktickému playtestu.

Pozadí, bestiář a vrstvy postavy mají popsaný původ a licence. Blizzard média používá volitelná čtecí galerie. Lokální importované audio zůstává uživatelským obsahem. [Asset manifest](ASSET_LICENSES.md)

## VII. Testy

Prošly lint, typecheck a build, 41 unit/komponentových testů, 11 integračních testů na QA PostgreSQL a 16 Chromium scénářů. Výsledky jsou v ignorovaných `.tmp/kingdom-final-{lint,typecheck,test,build,e2e}.log`. Regrese pokrývají vybavení, společníka, XP, offline protokol, audio, mobilní ovládání, oddělené OAuth sloty, kroniku a soukromí.

## VIII. Bezpečnost

Oba vlastní access a refresh tokeny jsou v PostgreSQL šifrované AES-256-GCM s oddělenými kontexty. Živé ověření obnovilo access tokeny v paměti, hodnoty v databázi zůstaly stejné. Starší pomocné skripty a výsledky QA nejsou sledovány Gitem. GitHub API potvrdilo veřejný origin. Synchronizace čeká na ověřený soukromý cíl.

Potenciálně kompromitovaný Google client secret vyžaduje rotaci vlastníkem. V existujícím Google klientu vytvoř nový secret, ulož ho jako `FORGE_YOUTUBE_CLIENT_SECRET` v ignorovaném serverovém prostředí, restartuj API a ověř oba sloty i obnovu tokenu. Po úspěchu deaktivuj kompromitovanou položku. Pokud hodnotu používá starší cloudová instalace, nejprve ji převeď na nový secret a samostatně ověř. Potom odstraň zbytečné místní kopie staré hodnoty. [Průvodce integracemi](CONNECTED_REALMS.md)

## IX. Zálohy

Umístění `%LOCALAPPDATA%/FORGE/Backups`. Výchozí `forge-living-kingdom-baseline-2026-12-12-fa641a6a.dump` a finální `forge-living-kingdom-final-2026-12-12-3390b510.dump` prošly obnovou v oddělené PostgreSQL 16 bez sítě. Finální obnova ověřila počty záznamů a omezení slotu společníka. Git bundle `forge-living-kingdom-2026-12-12.bundle` pokrývá celý lokální checkpoint včetně obnovovacího tagu.

## X. Checkpoint

`living-kingdom-recovery-2026-12-12` označuje obnovovací commit `0274d04`. `immersion-overhaul-checkpoint-2026-12-12` označuje konec aktuálního sprintu. Již migrovaná instalace startuje přes `pnpm doctor` a `pnpm dev`.

## XI. Kroky vlastníka

1. Dokončit výměnu potenciálně kompromitovaného Google client secretu.
2. Dokončit vlastní konfiguraci Meta a Discord jen pro ty služby, které mají být živé.
3. Na skutečném zařízení ověřit zvuk a hustotu mobilního rozhraní podle vlastní preference.

## XII. Otevřený rozsah

**PARTIAL** · širší bestiář a katalog společníků, všechny vrstvy zbroje, rozšířená kronika, plná statistika obsahu, samostatná odemykání achievementů a uživatelské milníky. **BLOCKED** · kvalitní 3D bez kompatibilních originálních nebo licencovaných modelů. **BLOCKED_USER_ACTION** · živý Instagram a Discord, volitelný osobní WoW profil, rotace secretu a soukromý remote. **NOT_STARTED** · samostatná klikací mapa a Trophy Room jako nové obrazovky. Stávající Síň trofejí zůstává dostupná.
