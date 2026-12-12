# FORGE · Cinematic Soul

12. prosince 2026 · výchozí `9db741d` · `cinematic-soul-baseline-2026-12-12`

Závěr sprintu je lokální `cinematic-soul-checkpoint-2026-12-12`. Původní Living World je zdokumentovaný níže. Změny využívají stávající modulární monolit a současné schéma PostgreSQL. Osobní databáze sloužila k ověření připravenosti a k záloze. Testy a snímky používaly syntetická data. Ledger zůstává jediným zdrojem XP.

| Bod zadání | Stav | Skutečný rozsah |
| --- | --- | --- |
| 1. Výchozí práce | COMPLETE | Daily Hunt, nezávislé Morning Vision a Evening Execution, Bestiář, Síň vítězství, Weekly Raid, šest arén, 65 šablon, idempotentní katalog, silové rekordy, portrét, titul, rám, inventář, tapety arén, Mystic maska, fanfára, adaptivní audio, Privacy Mode, offline RED ALERT a živý Blizzard katalog. Výchozí testy měly 50 unit/integračních a 13 Chromium scénářů. |
| 2. Nová práce | COMPLETE | Společné nastavení kosmetiky, symboly, tři podoby tapety, náhledy, aranže, časová atmosféra, vrstvy portrétu, WoW galerie a dvojí YouTube. Dashboard odkazuje na večerní zápis mimo Privacy Mode. V Huntu lze odlišit nově zapsaný výsledek od opakovaného uložení a zobrazit místní pečeť vítězství. |
| 3. Premium Material Design | PARTIAL | Osm sdílených tokenů, broušený kov, hrany, stíny, drahokamové akcenty a zachovaná místní typografie. Část materiálů tvoří barevné akcenty společného povrchu. Úplná výměna plochých prvků na všech obrazovkách zůstává otevřená. |
| 4. Mystic Symbol Collection | COMPLETE | Sedm kreslených emblémů s odděleným nastavením, aurou a pohybem. Soukromý závazek 1-1 používá původní uložený čas a výchozí masku. |
| 5. Living Variability | PARTIAL | Per Session, Per Refresh, Daily, Fixed a Random From Favorites pro kosmetický výběr. Oblíbené jsou vybíratelné pro Mystic emblémy. Tapety používají ilustraci lokace, novou společnou kompozici Moonrise nebo rytý obsidián. Ornament, ambientní obraz, vítězný vzhled a uvítání používají sdílenou variantu. Hudební a zvukové varianty se zapínají samostatně. Chybí samostatné alternativní ilustrace pro každou arénu. |
| 6. Mikroanimace | PARTIAL | Skutečné CSS animace odlesku, rotace run, mlhy a jisker, náběh vrstvy zbroje, hover trofejí a animace XP. Pauza podle viditelnosti a RED ALERT, respekt k systémovému omezení pohybu. Jemný parallax, samostatná filmová odemykání a nové přechody všech lokací zůstávají otevřené. |
| 7. Quest a Level Up | PARTIAL | Medailon, varianty stylu a fanfáry, odlesk a animované XP podle odpovědi serveru. Level Up čte novou úroveň a skutečně odemčenou výbavu. Dobrovolný náhled spouští efekt bez odměny. Hlavní vítězství v Huntu má ilustraci a pečeť. Vlastní filmová choreografie pro legendární achievementy zůstává otevřená. |
| 8. Vizuální vrstvení | PARTIAL | Portrét, vybavený rám, originální vrstva bronzového štítu a aura vybaveného titulu na společném 2D rastru, s náhradním stavem při chybě obrázku. Kompletní zbroj, zbraně a plášť vyžadují kompatibilní grafický set. |
| 9. Interaktivní 3D | BLOCKED | Připravený návrh rendereru a specifikace assetů. Prototyp čeká na kompatibilní autorský rig a modely. [Character Renderer](CHARACTER_RENDERER.md) |
| 10. Blizzard grafika | PARTIAL | Čtecí galerie a oblíbené položky s oficiálními médii předmětů, achievementů a kreatur, podporovaní hostitelé a fallback. Živé Game Data HTTP 200 pro achievement médium, kreaturu a médium vzhledu. Profil konkrétní postavy čeká na jméno a realm. Galerie funguje odděleně od původní výbavy a bestiáře. |
| 11. Adaptive Audio Director | COMPLETE | Zachovaná lokální syntéza, route scény, měkké přechody, ducking, focus a uživatelské Rockstar audio. Karta vítězství časuje odlesk a počítání XP podle Web Audio. |
| 12. Soundtrack | PARTIAL | Alternativní aranže pro stávající profily, změna podle sdílené varianty a večerní/noční atmosféry, dva alternativní vítězné motivy. Samostatný ambientní zvukový mix po lokacích zůstává otevřený. |
| 13. Day & Night | COMPLETE | Ráno před 10, den do 18, večer do 22 a noc do 5 podle místního času zařízení. Volba mění tón scény a při zapnuté hudební variabilitě podporuje klidnější aranže. |
| 14. Cinematic Experience | COMPLETE | V Nastavení jsou pohromadě kosmetika, náhledy, variabilita, ambient, materiály, omezení pohybu, audio a Privacy Mode. Cinematic preset zapíná uživatel a respektuje nastavení hlasitosti i mute. |
| 15. RED ALERT | COMPLETE | Rubínový spouštěč, ztlumené pozadí a dekorace. Funguje offline po načtení. Citlivý text se ukládá jen výslovnou volbou a kopie do schránky je ruční. |
| 16. YouTube EN a CZ | COMPLETE | Samostatné callbacky, PKCE, cookies, šifrované tokeny, ověření ID, historie a místní odpojení. Původní slot zůstává dostupný jako EN. Pokus použít stejný kanál podruhé je odmítnut. Izolovaný test pokrývá obě připojení. |
| 17. Instagram a Discord | BLOCKED_USER_ACTION | Průvodce, čtecí adaptéry a izolované testy jsou k dispozici. Živý Instagram vyžaduje souhlas majitele profesionálního profilu a HTTPS callback. Discord vyžaduje instalaci vlastního bota do vlastního serveru. |
| 18. Živá autorizace | BLOCKED_USER_ACTION | Použij vlastní Google Cloud projekt a dvě callback URI, případně vlastní Meta aplikaci a Discord bota. V každé propojené službě spusť test a synchronizaci. [Přesná konfigurace a kroky](CONNECTED_REALMS.md) |
| 19. Testy | COMPLETE | Lint, typecheck a build, 52 unit a integračních testů na QA PostgreSQL a Chromium. Mimo jiné nezávislé YouTube sloty, reálné přehrání fanfáry, kosmetický náhled bez XP, výbava a fallback, soukromí i Daily Hunt. |
| 20. Vizuální QA | COMPLETE | Chromium v rozlišení 1920 × 1080, 1440 × 900, 1280 × 800, 768 × 1024 a 375 × 812. Celkem 51 snímků před a 51 po plus záznam `victory-preview.webm` v ignorované `.tmp/cinematic-soul-visual`. Před je archiv ověřeného Living World. Po má zapnutou kosmetiku a snímky používají Reduced Motion kvůli porovnatelnosti. Test zároveň ověřil skutečný postup časové osy odlesku při oslavě. |
| 21. Performance | PARTIAL | Warrior, 1920 × 1080, lokální headless Chromium, CPU emulované 4× pomaleji, 180 snímků na režim. S aktivním pohybem medián 33,3 ms a p95 33,4 ms. V Reduced Motion medián i p95 16,7 ms. Efekty mají lehčí režimy a mimo obrazovku nebo v neaktivní záložce se pozastavují. Fyzický telefon, Safari a subjektivní poslech mixu zůstávají k ověření. |
| 22. Licence | COMPLETE | Vlastní FORGE SVG a syntéza, ImageGen JPEG a licencovaný místní font jsou popsané odděleně od volitelných médií Battle.net a uživatelských importů. [Asset manifest](ASSET_LICENSES.md) |
| 23. GitHub | BLOCKED_USER_ACTION | GitHub API potvrdilo veřejný origin. Synchronizace čeká na ověřený soukromý cíl. |
| 24. Zálohy | COMPLETE | Mimo repozitář v `%LOCALAPPDATA%/FORGE/Backups`. PostgreSQL dump `forge-98bc41be065e.dump` ověřen obnovou v oddělené PostgreSQL 16. Git bundle `forge-cinematic-soul-2026-12-12.bundle` ověřen klonem a kontrolou objektů. |
| 25. Zbývající blokery | PARTIAL | Produktově zbývá kompletní grafický set zbroje, 3D prototyp, samostatné ambientní mixy a filmové efekty uvedené výše. Živá oprávnění a soukromý Git remote závisejí na majiteli. |
| 26. Spuštění | COMPLETE | Podporovaný lokální postup je níže. |

### Lokální spuštění

1. V kořeni použij `pnpm install --frozen-lockfile`, pokud chybí závislosti. Na již nastavené instalaci spusť `pnpm doctor`.
2. Na čerstvé instalaci zkopíruj `.env.example` do ignorovaného `.env`, nastav vlastní podpisový klíč a ověř cílový PostgreSQL server. Na ověřené prázdné databázi spusť `pnpm db:migrate`. Existující osobní databáze pro tento checkpoint potřebuje stávající schéma Living World.
3. V PowerShellu nastav `$env:FORGE_API_HOST='127.0.0.1'` a spusť `pnpm dev`. Web má adresu `http://localhost:5173`, API `http://localhost:3001`. Pro volitelné integrace použij jejich průvodce a vlastní serverové proměnné prostředí.

## Archiv · The Living World

11. prosince 2026 · lokální checkpoint `the-living-world-checkpoint-2026-12-11`

Výchozí stav `c4f26d5` byl čistý a odpovídal tagu Dragon Ascension. Samostatný výchozí tag je `the-living-world-baseline-2026-12-11`. Audit ověřil modulární Fastify, React a PostgreSQL architekturu, ledger XP, stávající vybavení, soukromé záznamy, Daily Journey, audio, Git origin a obnovitelný dump. Prošly výchozí build, typecheck, lint a 47 unit a integračních testů.

Implementační commity jsou `718f708` pro fanfáry a adaptivní audio a `f3c0fbf` pro Daily Hunt, osobní katalog, vizuály, RED ALERT a čtecí integrace.

| Oblast | Stav | Ověřený rozsah |
| --- | --- | --- |
| Osobní svět Asiru | COMPLETE | Na základě existujícího účtu přidáno pět arén a 65 šablon. Šest arén je namapovaných. Opakování přidalo nulu, archiv a úpravy zůstávají. Žádné automatické questy, odměny nebo finanční záznamy. Rekordy 75, 100 a 150 kg a součet 325 kg byly potvrzeny na osobní databázi. |
| Daily Hunt | COMPLETE | Morning Vision má jednu hlavní a dvě volitelné vedlejší pozice. Evening Execution podporuje nezávislé skutečné výsledky, vděčnost, reflexi, ponaučení a pocit ze dne. Relace používají datum, časové pásmo a oddělené revize. Vítězství propojené s questem zachovává jednu odměnu v ledgeru. |
| Creature matching a bestiář | COMPLETE | Deterministické české a anglické shody, ruční výběr, trvalé ID a původ vizuálu. Šest originálních lokálních kreatur. Síň vítězství, výskyty, data, počty, opakující se typy překážek a jedna týdenní výzva. |
| Living Character a vybavení | PARTIAL | Reálný portrét v hero, Postavě a Inventáři, uložený titul, grafické sloty a kosmetický emblém a rám. Ilustrované odměny, filtry, nahlédnutí do aktuálního slotu, equip/unequip a rarita. Plné vrstvení zbroje čeká na kompatibilní assety. |
| Interaktivní 3D | NOT_STARTED | Připravený návrh rendereru a asset brief pro vlastní modely, sloty a 2D zálohu. [Character Renderer](CHARACTER_RENDERER.md) |
| Quest fanfára a oslavy | COMPLETE | V Chromium původně při rychlém přijetí a dokončení quest připsal XP, ale rozběhnutý zvuk zahodil fanfáru. Před opravou chyběl Web Audio oscillator pro dokončení. Nový test ověřil jeho naplánování v běžícím AudioContextu a skutečnou odměnu. Oslavy mají tři intenzity a respektují reduced motion. |
| Adaptivní audio | COMPLETE | Lokální syntéza, přepínání podle route, přechod s překryvem a úklidem, ducking, volby hlasitosti, focus, mute, režim pevné hudby i uživatelský Rockstar import. Subjektivní kvalita mixu je k ručnímu playtestu. |
| Pozadí a Mystic | COMPLETE | Tónované panely a tapety lokací s volbou intenzity. Mystic u rekordů má výchozí masku, volitelný symbol a soukromé oslavy. Osobní tracker zůstal uložený. |
| Privacy Mode a RED ALERT | COMPLETE | Nápověda pro sdílení, skrytí soukromých rozhraní a sociálních metrik, utlumení Mystic, omezené vyhledávání a potvrzovaný plný export. RED ALERT funguje po načtení aplikace bez připojení. Rozepsaný citlivý text se standardně neukládá. Ruční kopie kontextu funguje přes schránku. |
| Externí AI kouč | NOT_STARTED | Lokální RED ALERT má ruční kopii kontextu. Integrace s placenou službou není součástí tohoto checkpointu. [RED ALERT](RED_ALERT.md) |
| World of Warcraft | PARTIAL | Volitelný serverový adaptér ověřil živě předmět, jeho médium, vzhled, achievement a oficiální obrázek kreatury. Neznámá ID používají bezpečný fallback. Profil, vybavení a média volitelné uživatelovy postavy vyžadují konfiguraci. Blizzard data jsou v odděleném panelu, lokální postava a bestiář používají originální grafiku. |
| YouTube, Instagram, Discord | BLOCKED_USER_ACTION | Stávající OAuth, čtení a mock testy jsou zachované. Živé spojení vyžaduje autorizaci vlastních účtů a instalaci Discord bota. V jedné instalaci může mít účet FORGE současně jeden kanál YouTube. |
| Rockstar sociální statistiky | PARTIAL | Oddělené zdroje, datum, stav a ruční synchronizace. Grafy používají skutečné historické snímky jednotlivých metrik. Projekty a ruční analytika zůstávají dostupné. Zobrazení živých sociálních statistik čeká na autorizaci. |
| Git a PostgreSQL | COMPLETE | Lokální bundle a dump jsou uložené mimo repozitář a ověřené klonem nebo oddělenou obnovou. |
| GitHub synchronizace | BLOCKED_USER_ACTION | GitHub API potvrdilo `public`. Pro vzdálenou zálohu je potřeba oddělený ověřený soukromý cíl. |
| Safari, fyzický telefon | NOT_STARTED | Chromium ověřilo mobilní viewporty. Praktický test fyzického zařízení a ruční ověření zvuku jsou v roadmapě. |

Živé Game Data API bylo voláno z osobního serverového klienta. Odpověď 200 byla potvrzena i pro metadata kreatury s oficiálním ID 2671. Mocky samostatně ověřují namespace, cache, 429 a filtrování neautorizovaných URL médií. Živý WoW profil a sociální účty čekají na konfiguraci nebo autorizaci. [Connected Realms](CONNECTED_REALMS.md)

## QA a screenshoty

Prošly lint, typecheck, build, **50 unit a integračních testů** a **13 scénářů Playwright v Chromium**. Prohlížeč pokryl reálný výsledek prokliku na misi, Morning Vision, odlišný skutečný večer, uložení kreatury, bestiář, soukromí, RED ALERT při odpojené síti, audio, profil, viditelnou změnu rámečku při nasazení a mobilní navigaci. Restart API ověřil přetrvání Hunt. Přihlášení v prohlížeči používá syntetické účty, osobní data Asiru byla ověřena dotazem na místní databázi.

Vizuální matice pořídila 51 screenshotů se syntetickými daty při 100 % zoomu. Kontrola sledovala tok navigace, vodorovný rozsah, vykreslení atlasů, panelů a pozadí. Na 375 px je celý nápis RED ALERT viditelný a stránka zůstává bez vodorovného přesahu. Přehrávač byl zkoušen při přepnutí arény a rychlém návratu, přechod má trvání přibližně 850 ms. Orientační výstup balíčku je přibližně 390 kB JS bez komprese a 120 kB gzip. Měření na fyzickém telefonu a subjektivní poslech zůstávají k osobnímu playtestu.

- Dashboard 1920 × 1080 [před](../.tmp/dragon-visual/after/1920x1080/dashboard.png) · [po](../.tmp/living-world-visual/after/1920x1080/dashboard.png)
- Arény 1440 × 900 [před](../.tmp/dragon-visual/after/1440x900/areny.png) · [po](../.tmp/living-world-visual/after/1440x900/areny.png)
- Dashboard 1280 × 800 [před](../.tmp/dragon-visual/after/1280x800/dashboard.png) · [po](../.tmp/living-world-visual/after/1280x800/dashboard.png)
- Tablet 768 × 1024 [před](../.tmp/dragon-visual/after/768x1024/dashboard.png) · [po](../.tmp/living-world-visual/after/768x1024/dashboard.png)
- Mobil 375 × 812 [před](../.tmp/dragon-visual/after/375x812/dashboard.png) · [po](../.tmp/living-world-visual/after/375x812/dashboard.png)
- Nové obrazovky [Daily Hunt](../.tmp/living-world-visual/after/1920x1080/daily-hunt.png) · [Síň a bestiář](../.tmp/living-world-visual/after/1920x1080/bestiar.png) · [inventář](../.tmp/living-world-visual/after/1920x1080/vybava.png)
- Přehledy [desktop](../.tmp/living-world-visual/after-1920x1080-overview.jpg) · [mobil](../.tmp/living-world-visual/after-375x812-overview.jpg)

Nový portrét, tapeta, výbava a bestiář vznikly vestavěným ImageGen a jsou v lokálním balíčku jako optimalizované JPEG. Starý drak s nedoloženým původem zůstal dostupný ve výchozí Git revizi. Hudební a vítězné motivy vznikají originální místní syntézou. [Asset manifest](ASSET_LICENSES.md), [Design System](DESIGN_SYSTEM.md), [audio](AUDIO_SYSTEM.md)

## Lokální start a záloha

1. V kořeni ForgeWoW ponech osobní `.env` a spusť `pnpm install` a `docker compose up -d postgres`.
2. Na čerstvé databázi použij `pnpm db:migrate`. Při přechodu z Dragon Ascension použij po ověřené záloze `pnpm db:migrate --living-world-only`. Na této osobní instalaci je hotovo.
3. Pouze na ověřené osobní databázi lze spustit `pnpm --dir packages/db db:personal-world --apply-asiru`. Tato osobní instalace už katalog má. Pro QA používej izolovanou databázi z `FORGE_QA_DATABASE_URL`.
4. Spusť `pnpm run doctor` a `pnpm dev`, potom otevři `http://localhost:5173`. API používá výchozí port 3001. [README](../README.md)

- Předmigrační PostgreSQL dump je `forge-b8c024aafda9.dump`. Konečný dump `forge-092029412c71.dump` má SHA-256 `944F23A3629757553F6F91A9995E3EB168EFD74717AFB5D68E7CE20DD9E999D0`. Oba archivy jsou v `%LOCALAPPDATA%\FORGE\Backups`, obnovené pomocí `pg_restore` do odděleného kontejneru PostgreSQL 16 bez sítě.
- Git bundle `%LOCALAPPDATA%\FORGE\Backups\forge-the-living-world-2026-12-11.bundle` ukládá větve a tagy. Ověření používá `git bundle verify`, testovací klon a porovnání `main` a checkpointu.
- Pro vzdálenou zálohu vytvoř samostatný soukromý repozitář, ověř jeho viditelnost přes `gh repo view OWNER/REPO --json visibility` a použij `git remote add backup <soukroma-URL>`. Po `git fetch backup` ověř prázdnou cílovou větev nebo kompatibilní historii. Teprve po kontrole citlivých údajů synchronizuj příkazem `git push backup main refs/tags/the-living-world-checkpoint-2026-12-11`.

Použitý je stabilní lokální checkpoint. Finální tag `the-living-world-2026-12-11` zůstává podmíněný zbývající produktovou částí, živou autorizací a playtestem.

## Archiv · Dragon Ascension

11. prosince 2026 · lokální checkpoint `dragon-ascension-checkpoint-2026-12-11`

Výchozí stav `eeb3a3b` je označený `dragon-ascension-baseline-2026-12-11`. Regrese „Přejít k misi“ byla reprodukována v Chromium na výchozím kódu. Výběr questu už nastavil `#featured-quest`. Další proklik měnil pouze navigaci, takže efekt závislý na hodnotě kotvy znovu neběžel. Oprava v `6122a63` sleduje jednotlivé navigace a po vykreslení posune misi do viewportu a zaostří její nadpis. Test nejprve selhal na výchozím kódu a po opravě prochází i při opakovaném prokliku se stejnou kotvou.

| Oblast | Stav | Ověřený rozsah |
| --- | --- | --- |
| P0 a Dnešní cesta | COMPLETE | Prázdný den, check-in, vznik a připnutí mise, proklik, dokončení s XP, večerní reflexe a návrat z hlavních sekcí. |
| Mystic | COMPLETE | Zakrytá karta u rekordů a zkratka z hero. Vlastní historie, přístupné odhalení, korekce, reset s potvrzením, 24hodinové milníky a jejich zachování bez penalizace XP. V osobní databázi založen chybějící závazek Asiru s pásmem Europe/Prague a érou Obsidian Dragon. |
| Character Editor a éry | COMPLETE | Asiru, Gnostik, Obsidian Dragon, sezónní Sagittarius, motto a editovatelné The Order. Samostatné znamení narození, média profilu a historie éry. Soukromá reflexe se zobrazuje a exportuje po výslovném otevření nebo souhlasu. Datum začátku při založení éry zůstalo otevřené. |
| Golden Blade | COMPLETE | Lokální Cormorant Garamond s českými znaky, broušený kov na hlavních akcích a postupu, čitelnější nadpisy a karty, kontrastní hero v šesti arénách a čitelná rarita trofejí. |
| Connected Realms | PARTIAL | Sdílený kontrakt pro sociální adaptéry, bezpečný callback a šifrované tokeny, stav, ruční test a synchronizace, 30 dní snímků, odpojení a diagnostika. Blizzard má vlastní serverový adaptér pod společnou obrazovkou. |
| Blizzard · Hearthstone | PARTIAL | Živý Game Data API dotaz vrátil `blizzard/fresh` v 17:33 CET. Samostatná sezónní karta, lokální opt-in, cache a ruční synchronizace. Oblíbené karty, kolekce a výběr ilustračního katalogu zůstávají otevřené. Pro širší využití grafiky je potřeba ověřit konkrétní použití podle podmínek. [Blizzard Developer API Terms](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use) |
| YouTube | BLOCKED_USER_ACTION | Audit dostupných větví, tagů, historie a místní konfigurace nenašel starý adaptér. Nový OAuth s PKCE, Data API, Analytics, video a retenční metriky ověřené mocky. Živé spojení vyžaduje Google Cloud klienta a autorizaci kanálu. |
| Instagram | BLOCKED_USER_ACTION | Instagram Login, výměna a obnova tokenu, profil, příspěvky a Insights ověřené mocky. Živé spojení vyžaduje vlastní konfiguraci Meta, HTTPS callback a souhlas profesionálního účtu. |
| Discord | BLOCKED_USER_ACTION | Čtecí Get Guild, počty a stav při rate limitu ověřené mocky. Živé připojení čeká na instalaci osobního bota ve správném serveru a serverový token. |
| Rockstar | PARTIAL | Připojené účty, oddělené metriky se zdrojem a obdobím, snímky v čase, přehled položek a přímé propojení videa s projektem. Ruční analytika, projekty, náměty a questy jsou dostupné okamžitě. Živé metriky tří služeb čekají na autorizaci. |
| GitHub synchronizace | BLOCKED_USER_ACTION | `origin` je podle GitHub API veřejný. Práce je lokální a Git bundle je uložený mimo repozitář. |
| PostgreSQL a lokální Git | COMPLETE | Záloha po migraci, izolovaná obnova a ověřený bundle se všemi místními refs. |
| Fyzický telefon a Safari | NOT_STARTED | Ověřený mobilní Chromium viewport. |

Průvodce nastavením obsahuje přímé portály, scopes, nastavení callbacků a kroky pro obnovení přístupu. CTR miniatur z YouTube Studia se zadává ručně. Instagram může poskytovat různé metriky podle typu obsahu, rozsahu souhlasu a verze API. [Connected Realms](CONNECTED_REALMS.md)

## QA a vizuální výsledek

Prošly `pnpm lint`, `pnpm typecheck`, `pnpm build`, **47 unit a integračních testů** a **10 scénářů Playwright v Chromium** včetně samostatné vizuální matice v jednom běhu. API test restartuje aplikaci a kontroluje uložení postavy i éry. OAuth test pokrývá chybějící cookie, chybný a opakovaný state, PKCE, obnovu a vymazání uložených tokenů. Provider mocky kontrolují data a bezpečnou diagnostiku. Prohlížeč pokryl převod zimního času v Praze, výpočet uplynulé doby, opravu a reset v testovacím účtu, audio během navigace, soukromí, průvodce a mobilní navigaci. Vizuální matice ověřila nahrání obrázků arén a vodorovný rozsah na pěti viewports při 100 % zoomu. Historické a nové screenshoty mají syntetická data.

- Dashboard 1920 × 1080 [Obsidian UI](../.tmp/obsidian-visual/after/1920x1080/dashboard.png) · [Golden Blade](../.tmp/dragon-visual/after/1920x1080/dashboard.png)
- Arény 1440 × 900 [Obsidian UI](../.tmp/obsidian-visual/after/1440x900/areny.png) · [Golden Blade](../.tmp/dragon-visual/after/1440x900/areny.png)
- Dashboard 1280 × 800 [Obsidian UI](../.tmp/obsidian-visual/after/1280x800/dashboard.png) · [Golden Blade](../.tmp/dragon-visual/after/1280x800/dashboard.png)
- Tablet 768 × 1024 [Obsidian UI](../.tmp/obsidian-visual/after/768x1024/dashboard.png) · [Golden Blade](../.tmp/dragon-visual/after/768x1024/dashboard.png)
- Mobil 375 × 812 [Obsidian UI](../.tmp/obsidian-visual/after/375x812/dashboard.png) · [Golden Blade](../.tmp/dragon-visual/after/375x812/dashboard.png)
- Přehledy Golden Blade [desktop](../.tmp/dragon-visual/after-1920x1080-overview.jpg) · [mobil](../.tmp/dragon-visual/after-375x812-overview.jpg)

Šest arén používá původní ilustrace vytvořené ImageGen pro FORGE v předchozí fázi. Hero drak je starší lokální asset z checkpointu `1e9e59b`, samostatnou licenci v repozitáři nemá doloženou. Nová typografie používá SIL OFL 1.1. Blizzard obrázky se načítají z ověřeného hostitele pouze podle nastavení sezónní karty a patří pod podmínky Game Data API. [Design system a původ souborů](DESIGN_SYSTEM.md)

## Lokální start a zálohy

V kořeni ForgeWoW ponech osobní `.env`. Aktualizovaná osobní Compose databáze už má obě migrace. Při instalaci na jiné kopii použij návod v README a první spuštění proveď přes `pnpm install`, `docker compose up -d postgres` a `pnpm db:migrate` pro prázdnou databázi. Po migraci spusť `pnpm run doctor` a `pnpm dev`, potom otevři `http://localhost:5173`. API běží na portu 3001. [README](../README.md)

- PostgreSQL byl uložen mimo Git jako `%LOCALAPPDATA%\FORGE\Backups\forge-1a194d7605f7.dump` a obnoven pomocí `pg_restore --exit-on-error --single-transaction` do kontejneru PostgreSQL 16 bez sítě. SHA-256 `368429C29D73634E43489C7C6AED418AFB208E56FF817F09BF83932E9A76CD4E`.
- Git bundle `%LOCALAPPDATA%\FORGE\Backups\forge-dragon-ascension-2026-12-11.bundle` ověř `git bundle verify <cesta>`. Git bundle obsahuje lokální větve a tagy. Ignorované screenshoty, databázové archivy a soubory prostředí zůstanou v lokálních adresářích.
- Vzdálená záloha vyžaduje soukromý repozitář vyhrazený pro FORGE. V GitHubu vytvoř nebo vyber prázdný soukromý repozitář a ověř jeho viditelnost přes `gh repo view OWNER/REPO --json visibility` pod správným osobním účtem. Po kontrole historie a souborů přidej samostatný cíl `git remote add backup <soukroma-URL>`. Ověř ho přes `git remote get-url backup`. Po `git fetch backup` ověř, že jeho `main` je prázdná nebo předchůdcem místní větve. Potom lze synchronizovat `git push backup main refs/tags/dragon-ascension-checkpoint-2026-12-11`. Pro existující odlišnou historii nejprve zvol správný cíl.

Pro stabilní předání je použitý checkpoint tag. Release tag `dragon-ascension-2026-12-11` čeká na dokončení zbývající produktové části a ověření živých připojení.

## Archiv · Obsidian UI

11. prosince 2026 · lokální release `obsidian-ui-2026-12-11`

## Výchozí stav a výsledek

Výchozí `main` a release Immortal Realms odpovídaly commitu `9a054c2`. Strom byl čistý a 43 výchozích testů prošlo. Místní tag `obsidian-ui-baseline-2026-12-11` označuje tento bod. Zdroj UX problémů a úpravy jsou v [UX auditu](UX_AUDIT.md).

Nový shell přidal Domů na každou obrazovku, zmenšitelný desktopový sidebar, spodní mobilní navigaci, drobečkovou navigaci a rychlé akce. Hledání Ctrl+K, soukromí i hudba zůstávají globální. Dashboard používá dostupnou šířku, původní ilustraci draka, výrazné číselné karty, údaje postavy a odkazy do souvisejících detailů. Asiru má uloženou třídu Gnostik a rekordy 75 / 100 / 150 kg, tedy 325 kg.

Dnešní cesta odvozuje stavy z uloženého check-inu, vybraného questu, dokončení questů, protivníka a dnešního záznamu deníku. Protivník i reflexe jsou volitelné. Uložení mise používá stejný denní záznam a ponechá dříve vyplněné hodnoty i soukromou reflexi. Nový hráč může otevřít nebo přeskočit průvodce a později si ho zobrazit v Nastavení.

## Stav modulů

| Oblast | Stav | Ověřený rozsah |
| --- | --- | --- |
| Shell, Dashboard a denní cesta | COMPLETE | Domů, aktivní stav, zúžení, mobilní menu, výběr mise, denní CTA a odkazy na profil a rekordy |
| Design system | COMPLETE | Barvy a kontrast tokenů, typografie, komponenty, 44px navigace, focus a reduced motion |
| Mystic Sanctuary | COMPLETE | Měsíční ilustrace, vstup k deníku a oddělený tracker vyžadující otevření |
| Hall of Strength | COMPLETE | Kovárna, dominantní skutečné rekordy, historie, formulář výkonu a tréninkový deník |
| Arcane Workshop | COMPLETE | Modrá dílna, přímá akce technického výstupu, dovednosti a historie |
| Crimson Stage | COMPLETE | Rudá scéna, obsahové projekty YouTube a Instagramu, manuální metriky a původní grafy |
| Emerald Citadel | COMPLETE | Smaragdová ilustrace a vědomé otevření finančního deníku |
| Obsidian Monastery | COMPLETE | Obsidián a měď, spánek, denní režim a check-in |
| Postava, statistiky a výbava | COMPLETE | Profil se uloženou třídou, editace, XP, arény, výbava a přímé odkazy |
| Achievementy a herní odezva | PARTIAL | Trofeje mají kategorii, raritu, podmínku a stav. Datum je k dispozici u událostí silových rekordů. Odvozené odměny bez historického timestampu zobrazují skutečný stav odemčení. |
| Blizzard | COMPLETE | Stav, cache, čas úspěchu, obnovovací akce, konfigurace a zachovaný Hearthstone panel |
| YouTube | BLOCKED | V dostupných zdrojích, Git historii a šabloně konfigurace nebyl nalezen obnovitelný OAuth, scopes ani úložiště tokenů. Rockstar funguje v ručním režimu. Další implementace vyžaduje autorizaci účtu. [Google OAuth pro YouTube Analytics](https://developers.google.com/youtube/reporting/guides/authorization), [Reports Query](https://developers.google.com/youtube/analytics/reference/reports/query) |
| Instagram a Discord | PLANNED | Informační karty a oficiální dokumentace. [Instagram Platform](https://developers.facebook.com/docs/instagram-platform/), [Discord for Developers](https://discord.com/developers/docs/intro) |
| GitHub | BLOCKED | Integrace ukazuje identitu lokálního release. Nastavený remote byl znovu ověřen jako veřejný. Synchronizace čeká na ověřený soukromý cíl. |
| Audio a soukromí | COMPLETE | Zachovaný přehrávač i nastavení při navigaci. Test importu, mute, focus, reduced motion a zavření soukromých panelů. |
| Fyzický telefon a osobní playtest | PARTIAL | Chromium ověřilo mobilní viewporty. Safari, fyzické zařízení a dlouhodobý osobní poslech zůstávají k praktickému ověření. |

## QA a screenshoty

Build, lint, typecheck a 43 unit a integračních testů prošly. Playwright dokončil 9 scénářů v Chromium. Sada ověřila přihlášení, návrat Domů ze všech devíti dalších hlavních sekcí, mobilní nabídku, výběr a dokončení mise, XP, check-in, zachování uloženého stavu po reloadu, soukromý tracker, výkon Warrior, arény, výbavu, Connected Realms, hledání, večerní reflexi, přehrávání během navigace a oddělení účtů. Zachovaný integrační test restartuje API a znovu kontroluje uložený soukromý stav. Izolovaná obnova ověřila databázové archivy.

Výchozí sada má 32 a release sada 47 screenshotů. Browser zoom byl výchozích 100 %. Rozměry jsou 1920 × 1080, 1440 × 900, 1280 × 800, 768 × 1024 a 375 × 812. Zkontrolovány byly kontaktní přehledy všech hlavních obrazovek na desktopu i telefonu a jednotlivé snímky dashboardu a arén. Uvolněný prostor, čitelnost, nahrání všech šesti obrázků a vodorovný rozsah ověřila měření nebo prohlídka podle povahy kontroly. Podrobnosti výpočtu kontrastu jsou v [design systemu](DESIGN_SYSTEM.md). Živý serverový dotaz Blizzard vrátil `source=blizzard`, `status=fresh` a čas posledního úspěchu. Lokální `doctor` potvrdil aktuální PostgreSQL i dostupné porty API a webu.

- Desktop dashboard [před](../.tmp/obsidian-visual/before/1920x1080/dashboard.png) · [po](../.tmp/obsidian-visual/after/1920x1080/dashboard.png)
- Mobilní dashboard [před](../.tmp/obsidian-visual/before/375x812/dashboard.png) · [po](../.tmp/obsidian-visual/after/375x812/dashboard.png)
- Arény na 1440 px [před](../.tmp/obsidian-visual/before/1440x900/areny.png) · [po](../.tmp/obsidian-visual/after/1440x900/areny.png)
- Všechny obrazovky [desktop](../.tmp/obsidian-visual/after-1920x1080-overview.jpg) · [mobil](../.tmp/obsidian-visual/after-375x812-overview.jpg)
- Jednotlivé snímky [1920 px](../.tmp/obsidian-visual/after/1920x1080/) · [1440 px](../.tmp/obsidian-visual/after/1440x900/) · [1280 px](../.tmp/obsidian-visual/after/1280x800/) · [tablet](../.tmp/obsidian-visual/after/768x1024/) · [mobil 375 px](../.tmp/obsidian-visual/after/375x812/)

## Git, data a spuštění

- `9a054c2` · výchozí lokální release Immortal Realms
- `2349b30` · implementace Obsidian UI s testy
- `obsidian-ui-2026-12-11` · release dokumentace a ověřený lokální checkpoint
- `origin/main` · `a80eeb258ef1b0ef77ea2912ba0fca0bf68cfa9b`, veřejný remote, žádný push
- Záloha před změnou třídy `%LOCALAPPDATA%\FORGE\Backups\forge-3deed27b3a0c.dump`, SHA-256 `A8EB59C7AD1C4FEC2A2BBF04E6F9A124B6480C0A9CB81F46A19BB0843A2BAE8E`
- Release záloha `%LOCALAPPDATA%\FORGE\Backups\forge-4aa42ae90755.dump`, SHA-256 `658412602CB57FD7B2C1E09536247B4A6DBCE64566B3D8AA7B2BEAAFE3FC8437`

Oba archivy prošly obnovením v odděleném PostgreSQL kontejneru bez sítě. Úprava schématu nebyla potřeba. Jediná úprava osobního profilu v tomto sprintu nastavila výslovně požadovanou třídu Gnostik na přesné shodě Asiru. Screenshoty a testovací účty používají syntetická data. PostgreSQL zůstává na loopback portu.

V kořeni ForgeWoW spusť:

```powershell
pnpm.cmd install --frozen-lockfile
docker compose up -d --wait postgres
pnpm.cmd run doctor
pnpm.cmd dev
```

Otevři `http://localhost:5173`. API běží na portu 3001. Prázdná databáze potřebuje `pnpm.cmd db:migrate` před příkazem `doctor`. Podrobná obnova i QA jsou v [README](../README.md).

## Praktický playtest

1. Přihlas se jako Asiru a zkontroluj třídu, 325 kg a návrat Domů z Postavy.
2. Z prázdného dne ulož check-in a vyber jednu skutečnou misi během dvou až tří interakcí z vhodného vstupu. Sleduj, jestli je další akce zřetelná.
3. Dokonči misi a zkontroluj XP v Kronice. Vyzkoušej den s regenerací a den s volitelným protivníkem.
4. Najdi jednu konkrétní rychlou akci přes menu a druhou přes Ctrl+K. Ověř nové záznamy v odpovídající aréně.
5. Na skutečném telefonu přejdi přes Další do Výbavy a Integrací, spusť hudbu a vyzkoušej změnu sekce i režim soukromí.
6. Zapiš večerní reflexi a po reloadu ověř indikátor. Při sdílení obrazovky zapni režim soukromí a zkontroluj zavření panelu.
7. Projdi tření v navigaci, čitelnost a rušivé zvuky. Poznamenej si situaci, šířku zařízení a cestu k reprodukci.

[AI handoff pro FORGE App](AI_HANDOFF.md)

---
# FORGE Immortal Realms · release report

11. prosince 2026 · lokální release `immortal-realms-2026-12-11`

## Výchozí stav a synchronizace

`main` začínal na `a80eeb258ef1b0ef77ea2912ba0fca0bf68cfa9b`, shodně s živou `origin/main`. Existoval funkční základ postav, arén, questů, check-inů, protivníků a XP ledgeru. Lokální strom obsahoval 25 změněných sledovaných souborů a rozpracovanou kampaň, Hearthstone adaptér, design i QA. Výchozí práce je v commitu `1e9e59b`. Dva ZIP archivy zůstaly lokálně. Výchozí build, typecheck a 39 testů s izolovanou QA prošly. Lint nejdřív zastavily uvozovky v Hearthstone modulech. Sprint je opravil spolu s chybějícím připojením izolované QA v CI.

GitHub API potvrdilo, že `zdenekdejcmar/FORGE` je veřejný, bez zapnutých GitHub Pages, domovské URL a záznamů deploymentu. Při závěrečné kontrole dál ukazoval na `a80eeb2`. Podmínka soukromého vzdáleného úložiště zůstává nesplněná. Lokální checkpointy nemají vzdálenou kopii. Samostatnou hostovanou webovou verzi se nepodařilo doložit. Webová aplikace v tomto repozitáři sdílí zdrojový kód s API a používá vlastní lokaci PostgreSQL podle nastavení. Git přenáší zdroj a dokumentaci. Zálohy PostgreSQL přenášejí data.

První kontrola osmi revizí hledala známé tokeny a cesty citlivých souborů. Porovnání s efektivními přihlašovacími hodnotami našlo shodu mezi osobním podpisovým klíčem JWT a veřejnou vývojovou šablonou. Lokální klíč byl nahrazen unikátním a ostatní položky prostředí byly ověřeny proti původnímu stavu. Následná kontrola 286 textových Git objektů našla nula shod s efektivním klíčem JWT a hodnotami osobního Blizzard klienta. Příští start vyžaduje nové přihlášení. PostgreSQL Compose publikuje port pouze na `127.0.0.1:5432`. Po restartu zůstal připojen stejný datový svazek a počáteční záznamy Asiru prošly kontrolou. Testovací účty vznikly v izolované QA databázi. Rozsah kontroly historie byl omezený na zvolené vzory, cesty a aktuální hodnoty.

## Funkce a stav

| Modul | Stav | Ověřený rozsah |
| --- | --- | --- |
| Secure Foundation | COMPLETE | Lokální checkpoint, kontrola stavu a zálohovaná PostgreSQL s izolovanou obnovou |
| GitHub synchronizace | BLOCKED | Nakonfigurovaný remote je veřejný |
| Postava, questy a XP | COMPLETE | Atomické připsání, level up, odkazy ze statistik na historii |
| Warrior rekordy | COMPLETE | 75 / 100 / 150 kg, total 325 kg, bez domyšlených dat. Detail, opravy, graf a událost achievementu při skutečném překonání |
| Soukromý Mystic tracker a milníky | COMPLETE | Přesný začátek, korekce, potvrzení resetu, soukromá historie a šest unikátních odznaků na účet |
| Denní check-in | COMPLETE | Požadované oblasti, denní mise, energie, soukromá reflexe, historie a uzavření dne |
| Mystic | COMPLETE | Sny, symboly, emoce, lucidita, meditace, reflexe a tracker |
| Warrior | COMPLETE | Tréninkové cviky, série, opakování, váhy, tělesná hmotnost, regenerace a grafy |
| Developer | COMPLETE | Kompetence, předpoklady Skill Tree, doložené výstupy, projekty, profesní cíle a freelance |
| Rockstar | COMPLETE | ASIRU, Rockstar Arc, videa, náměty, hudební projekty a ruční analytika s grafy podle období |
| Sovereign | COMPLETE | Soukromé příjmy, výdaje, rozpočty, rezervy, cíle a bydlení podle měn |
| Discipline | COMPLETE | Rutiny, spánek, hygiena, režim, pořádek, závazky a přístup k check-inům |
| Audio engine a hudba | COMPLETE | Pět původních hudebních profilů, efekty, import oprávněných souborů, playlist, hlasitosti, mute, focus a plynulá navigace |
| Hearthstone panel | COMPLETE | Zachovaná cache, diagnostika a funkční serverový dotaz v živé službě |
| Hearthstone audio adaptér | BLOCKED | Nepodařilo se doložit oficiální zdroj s oprávněním pro přehrávání ve FORGE |
| Férový protivník | COMPLETE | 1 HP, navázaný quest započítá jedno vítězství. Ruční potvrzení zůstává pro samostatnou akci |
| Inventář a herní odezva | COMPLETE | Odemčení, nasazení a uložení výbavy, karty achievementů, animace, přeskočení a reduced motion |
| Kronika a historie XP | COMPLETE | Dnešek, posledních sedm kalendářních dní a celá historie, kategorie a aréna questu |
| Vyhledávání a klávesnice | COMPLETE | Ctrl+K, rychlé akce, questy, arény, Warrior rekordy a názvy záznamů Developer a Rockstar |
| Privacy Mode a export | COMPLETE | Skryté soukromé panely, oddělené odpovědi, souhrnný AI Markdown a explicitní JSON export |
| Záloha a obnova | COMPLETE | Dva osobní PostgreSQL archivy, každý ověřený obnovou v odděleném kontejneru bez sítě |
| Sedmidenní uživatelský playtest | NOT STARTED | Doporučený scénář je uveden níže |
| Nasazená samostatná webová verze | NOT STARTED | Ve zdrojích a metadatech GitHub nebyla potvrzena |

## PostgreSQL a obnova

- `003-living-character` přidala `warrior_performances`, `warrior_records`, `mystic_periods` a `mystic_milestones`.
- `004-realms` přidala validovaný deník `realm_entries`.
- `005-equipment` přidala `character_equipment`. Kandidáty ověřila aplikace nad prázdnou QA databází i aditivními aktualizacemi. Osobní migrace proběhly po výchozí záloze.
- Základní hodnoty byly vloženy jen do místního osobního profilu Asiru. Podobně pojmenovaný testovací účet se lišil přesným názvem a používal testovací e-mailovou doménu. Hodnoty se vkládají bez historických dat a bez odměny. Historické odměny zůstávají zapsané v ledgeru.
- Výchozí archiv `%LOCALAPPDATA%\FORGE\Backups\forge-phase00-4b295890a4b7.dump`, SHA-256 `7A7BF7A405F18AFBF5C53B83F8EF1AED0592972A7A4E26CA42076DF9541CE59B`.
- Release archiv `%LOCALAPPDATA%\FORGE\Backups\forge-88e2041d1178.dump`, SHA-256 `9630436C2A0E466D0C85B104EA31B99C2EC2DE470DD3AC61919FAFB10FDAD8A9`.

Nový archiv vytvoří `powershell -NoProfile -File scripts/backup-postgres.ps1`. Zahrnuje PostgreSQL data a ověřuje návrat obnovou do samostatného kontejneru bez sítě. Pro ruční obnovu připrav novou PostgreSQL 16 databázi a spusť `pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d <izolovana_databaze> <archiv>`. Pro ověření nastav nové připojení v oddělené instanci aplikace. Osobní připojení přepínej až po kontrole schématu a záznamů. Importované hudební soubory mají vlastní lokální knihovnu prohlížeče. Podrobnosti jsou v [README.md](../README.md) a [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md).

## Ověření a screenshoty

Build, lint, typecheck, 43 unit a integračních testů a sedm scénářů Playwright Chromium prošly nad izolovanou databází. Testy pokryly obnovu relace, desktop a mobilní dashboard, idempotenci XP a milníků, persistenci po restartu API a PostgreSQL, oddělení účtů a soukromých odpovědí, audio import, mute, focus, reduced motion, nasazení výbavy a ruční export bez soukromých hodnot.

- [Dashboard 1440 px](../test-results/forge-flow-Obsidian-Dragon-74357-and-daily-mission-at-1440px-chromium/dashboard.png)
- [Dashboard 375 px](../test-results/forge-flow-Obsidian-Dragon-e0460--and-daily-mission-at-375px-chromium/dashboard.png)
- [Dashboard se syntetickými rekordy](../test-results/living-character-Warrior-r-130a7-rvive-navigation-and-reload-chromium/dashboard-records.png)
- [Warrior detail a historie](../test-results/living-character-Warrior-r-130a7-rvive-navigation-and-reload-chromium/warrior.png)
- [Kronika s filtrem a Privacy Mode](../test-results/chronicle-chronicle-Ctrl-K-Privacy-Mode-and-manual-export-chromium/chronicle.png)
- [Kronika 375 px](../test-results/chronicle-chronicle-Ctrl-K-Privacy-Mode-and-manual-export-chromium/chronicle-mobile.png)

Screenshoty zachycují lokální QA účty. QA dashboard ověřuje fallback při nedostupné sezonní ilustraci. Samostatné volání existujícího Blizzard adaptéru s osobní konfigurací vrátilo `source=blizzard` a `status=fresh`.

## Audio a známé hranice

Hudba a efekty pocházejí z originálního kódu FORGE. Oprávnění k souborům z lokálního importu spravuje uživatel. Blizzard oznámil API karet. Oprávnění pro přehrávání hudby v samostatné aplikaci nebylo doloženo. [AUDIO_SYSTEM.md](AUDIO_SYSTEM.md), [podmínky Blizzard Developer API](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use), [Blizzard Video Policy](https://www.blizzard.com/en-gb/legal/687de033-8e0a-4d0f-beda-b48712cb387f/blizzard-video-policy).

Desktop a mobilní rozvržení byly ověřeny v Chromium. Fyzický telefon, Safari a subjektivní poslech zůstávají součástí osobního playtestu. Data o YouTube a financích se zapisují ručně. Záznamy metrik YouTube se v grafu seskupují podle zadaného názvu videa. Privacy Mode je ovládání zobrazení ve FORGE. Soukromý JSON archiv obsahuje skutečná data účtu a patří do chráněného lokálního úložiště. Přenos hudební knihovny mezi prohlížeči vyžaduje dostupné vlastní audio soubory.

## Spuštění a checkpointy

V kořeni ForgeWoW spusť:

```powershell
pnpm.cmd install --frozen-lockfile
docker compose up -d --wait postgres
pnpm.cmd run doctor
pnpm.cmd dev
```

Web otevři na `http://localhost:5173`, API běží na portu 3001. Na tomto počítači je osobní schéma aktuální. Pro prázdnou databázi spusť po ověření cíle `pnpm.cmd db:migrate` před `doctor`. Podrobnosti ke starším instalacím a QA jsou v [README.md](../README.md).

| Checkpoint | Git |
| --- | --- |
| Výchozí stav vzdálené větve | `a80eeb2` |
| Výchozí lokální práce | `1e9e59b` |
| Living Character | `a622ff2` |
| Living Realms | `b77833f` |
| Immersive Experience | `71222af` |
| Chronicle & Intelligence | `7ea8db1` |
| Finální lokální release | `immortal-realms-2026-12-11` |

## Sedmidenní playtest

1. Přihlas se jako Asiru. Ověř postavu, dnešní misi a 325 kg na dashboardu.
2. Dokonči skutečný quest navázaný na protivníka. Po obnovení ověř jedno připsání za quest, případnou odměnu protivníka a 0 HP.
3. Ulož běžný check-in a vyzkoušej jeho soukromou část. Mystic otevři podle potřeby. Rozhodni, jestli znáš přesný začátek, před jeho zadáním.
4. Zapiš skutečný výstup v jedné aréně. Porovnej historii a graf v různých obdobích. Testovací silové rekordy zadávej v QA.
5. Vyzkoušej dva hudební profily, změnu stránky, mute a focus. Ověř ovládání na telefonu.
6. Vyhledej quest přes Ctrl+K. Stáhni týdenní Markdown, zkontroluj jeho obsah a ověř, že Privacy Mode zavře soukromé panely.
7. Vytvoř lokální archiv s ověřením obnovy. Projdi tření při každodenních akcích, případné chyby a aktuální výsledky.

Přenosný podklad pro webové vlákno FORGE App je v [AI_HANDOFF.md](AI_HANDOFF.md).

## Rejstřík změněných souborů

Změny proti výchozí větvi `a80eeb2`. A přidáno, M upraveno, D odstraněno, R přejmenováno.

```text
M	.github/workflows/ci.yml
M	.gitignore
A	AGENTS.md
A	CHANGELOG.md
M	README.md
M	apps/api/src/app.ts
A	apps/api/src/config/env.test.ts
M	apps/api/src/config/env.ts
A	apps/api/src/modules/campaign/day.ts
A	apps/api/src/modules/campaign/routes.ts
M	apps/api/src/modules/character/routes.ts
A	apps/api/src/modules/chronicle/export.ts
A	apps/api/src/modules/chronicle/routes.ts
M	apps/api/src/modules/daily/routes.ts
A	apps/api/src/modules/fairEnemies/rewards.ts
M	apps/api/src/modules/fairEnemies/routes.ts
A	apps/api/src/modules/hearthstone/card.test.ts
A	apps/api/src/modules/hearthstone/card.ts
A	apps/api/src/modules/hearthstone/routes.ts
A	apps/api/src/modules/integration/campaign.integration.test.ts
A	apps/api/src/modules/integration/chronicle.integration.test.ts
A	apps/api/src/modules/integration/living-character.integration.test.ts
A	apps/api/src/modules/integration/realms.integration.test.ts
M	apps/api/src/modules/journal/routes.ts
A	apps/api/src/modules/mystic/routes.ts
M	apps/api/src/modules/quests/routes.ts
A	apps/api/src/modules/realms/routes.ts
A	apps/api/src/modules/warrior/routes.ts
M	apps/api/src/plugins/db.ts
M	apps/api/src/shared/http/error-handler.ts
A	apps/web/public/art/obsidian-dragon.jpg
M	apps/web/src/App.tsx
A	apps/web/src/features/audio/ForgeAudio.tsx
A	apps/web/src/features/audio/audio.css
A	apps/web/src/features/audio/library.ts
A	apps/web/src/features/audio/synthesis.ts
M	apps/web/src/features/auth/AuthContext.tsx
M	apps/web/src/features/auth/RegisterPage.tsx
M	apps/web/src/features/character/ArenasPage.tsx
A	apps/web/src/features/character/CampaignSettingsForm.tsx
M	apps/web/src/features/character/CreateFairEnemy.tsx
M	apps/web/src/features/character/DailyCheckin.tsx
M	apps/web/src/features/character/DashboardPage.tsx
A	apps/web/src/features/character/black-empire.css
A	apps/web/src/features/character/checkin-labels.ts
A	apps/web/src/features/hearthstone/SeasonPanel.test.tsx
A	apps/web/src/features/hearthstone/SeasonPanel.tsx
A	apps/web/src/features/hearthstone/season.test.ts
A	apps/web/src/features/hearthstone/season.ts
A	apps/web/src/features/journal/ChroniclePage.tsx
A	apps/web/src/features/journal/ForgeTools.tsx
D	apps/web/src/features/journal/JournalPage.tsx
A	apps/web/src/features/journal/PrivateJournal.tsx
A	apps/web/src/features/journal/chronicle.css
A	apps/web/src/features/living/CheckinHistory.tsx
A	apps/web/src/features/living/InventoryPage.tsx
A	apps/web/src/features/living/MysticTracker.tsx
A	apps/web/src/features/living/RealmPage.tsx
A	apps/web/src/features/living/RealmStats.tsx
A	apps/web/src/features/living/WarriorPage.tsx
A	apps/web/src/features/living/living.css
M	apps/web/src/features/quests/QuestsPage.tsx
A	apps/web/src/features/quests/useQuestCompletion.ts
M	apps/web/src/lib/api.ts
M	apps/web/src/main.tsx
M	apps/web/tsconfig.json
M	apps/web/vite.config.ts
M	docker-compose.yml
A	docs/AI_HANDOFF.md
A	docs/AUDIO_SYSTEM.md
A	docs/DESIGN_SYSTEM.md
A	docs/PRODUCT_VISION.md
A	docs/PROJECT_STATE.md
A	docs/ROADMAP.md
A	e2e/character-recovery.spec.ts
A	e2e/chronicle.spec.ts
M	e2e/forge-flow.spec.ts
A	e2e/immersive.spec.ts
A	e2e/living-character.spec.ts
M	e2e/sprint02.spec.ts
M	package.json
M	packages/db/package.json
A	packages/db/src/doctor.ts
A	packages/db/src/environment.ts
M	packages/db/src/migrate.ts
A	packages/db/src/migrations/002-campaign.ts
A	packages/db/src/migrations/003-living-character.ts
A	packages/db/src/migrations/004-realms.ts
M	packages/db/src/schema.ts
M	packages/db/src/seed.ts
A	packages/domain/src/campaign.test.ts
A	packages/domain/src/campaign.ts
A	packages/domain/src/chronicle.ts
M	packages/domain/src/index.ts
A	packages/domain/src/living-character.ts
A	packages/domain/src/realms.ts
A	packages/validation/src/hearthstone.ts
M	packages/validation/src/index.ts
M	playwright.config.ts
A	scripts/backup-postgres.ps1
A	scripts/qa-environment.ts
A	scripts/test.ts
A	apps/api/src/modules/character/equipment.ts
A	apps/web/src/features/living/useInventory.ts
A	docs/RELEASE_REPORT.md
A	packages/db/src/migrations/005-equipment.ts
A	packages/domain/src/equipment.ts
```
