# FORGE VIII — NIGHTFALL

Lokální recovery checkpoint pro 14. prosince 2026. Výchozí stabilní commit byl `725ef15`. První commit Nightfall `fbe211a` spojuje práci Phase II s funkční herní smyčkou. Druhý commit přidává vlastní achievementy, odložené načítání mapy a trofejí a závěrečné ověření.

## Stav funkcí

| Oblast | Stav | Výsledek |
| --- | --- | --- |
| Daily Hunt a bossové | COMPLETE v ověřeném rozsahu | Historie, datum a pravý čas potvrzení, autosave a revize, ranní přehled na dashboardu. Střety mají uložené fáze a podmínky, odolnost, potvrzené vítězství, kroniku a Pečeť poraženého bosse. Vítězství připsalo XP pouze jednou. Odměnu za navázaný quest vlastní questový ledger. |
| Weekly Raid | COMPLETE v ověřeném rozsahu | Fáze, vlastní questy, přesun se zachováním potvrzených kroků, dokončení, vědomé ukončení a archivace. Staré týdenní záznamy zůstávají čitelné. |
| Achievementy a trofeje | PARTIAL | Editor vlastních cílů, ruční potvrzení, automatické vyhodnocení podle questů, bossů a rekordů, historie potvrzení a archiv. Síň trofejí zobrazuje získané výsledky. Rozsáhlý vestavěný katalog a volitelné vlastní odměny zbývají. |
| Vizuální obsah | PARTIAL | 34 ilustrovaných protivníků, z toho 16 nových originálních portrétů a 0 3D modelů protivníků. Katalog má 9 položek včetně čtyř stávajících společníků. Scéna zobrazuje přívěšek, Kovaný štít a novou pečeť i jednoho 3D společníka. Vlastní protivníci jsou předlohy uložené v prohlížeči. Rozšíření kolekce a plné 3D pokrytí zbývají. |
| Citadela a mapa | PARTIAL | 9 vstupů a prostorů včetně portálové mapy, 6 skutečných arén a centrální citadela. Mapa zobrazuje skutečný postup a počty aktivních aktivit. Pečeť přepíná vzhled citadely podle vlastnictví a nasazení. Další dekorace a průchozí prostorová místnost zbývají. |
| Postava | PARTIAL | Artikulovaný procedurální WebGL model, upravené materiály, idle animace a pohyb pláště, 3 účesy, kamera na obličej, 4 grafické profily a 2D fallback. |
| Osobní podoba | BLOCKED_USER_ACTION | Editor ořeže, zarovná a uloží tři lokální úhly. Přesná 3D podoba vyžaduje soukromé reference a odpovídající modelovací workflow. |
| Hudba | PARTIAL | Sedm plných MP3 Scott Buckley pod CC BY 4.0, import MP3/OGG/WAV, lokální metadata, oblíbené, ukázka, přiřazení lokací a přechody. Syntetické motivy a akční efekty zůstávají dostupné. Zbývá osobní poslech, případná hudba ASIRU a další nahrávky pro zvláštní situace. |
| Rockstar | PARTIAL | Všech šest spojení odpovědělo. Instagram vrátil profilovou fotografii, 11 z 11 náhledů a dostupné metriky lajků, komentářů, uložení, sdílení, dosahu a zhlédnutí. Tyto informace se dostanou do uloženého přehledu při synchronizaci. Živý přehled a uložený snímek jsou oddělené. Rozsáhlejší vazby komunitních milníků na achievementy zbývají. |
| Rotace | BLOCKED_USER_ACTION | Rotace Google a Meta secretů čeká na vlastníka. Lokální upozornění na 4. února 2027 v 09:00 SEČ je aktivní. |
| První průchozí místnost, dynamické počasí a další stretch cíle | NOT_STARTED | Citadela je lokální 2D rozhraní ke skutečným modulům. |

## Výkon a vizuální QA

Před přidáním nové pečeti klesl základní počet viditelných meshů v měřeném loadoutu z 57 na 43, počet trojúhelníků z 24 476 na 18 772 a geometrická data z přibližně 646 kB na 508 kB. Mesh count nezahrnuje stínový průchod. Finální odložený WebGL chunk má 568,01 kB minifikovaných a 147,34 kB gzip oproti 557,26 a 143,95 kB v první fázi. Největší část představují moduly WebGL rendereru Three.js. Hlavní chunk po oddělení mapy a trofejí má 497,78 kB. Vite stále upozorňuje na velikost odloženého WebGL chunku.

Prošlo 81 automatizovaných testů, lint, typecheck a build. Produkční Chromium běh prošel ve 28 scénářích s 51 snímky vizuální matice na pěti velikostech obrazovky. Po oddělení mapy a trofejí prošly další tři cílené scénáře. Chromium ověřilo všech sedm místních MP3, lokální Ogg Vorbis, WAV a 18 syntetických motivů, včetně přehrání po reloadu. U živých integrací byly odděleně ověřeny přímé odpovědi a zobrazení stávajících uložených snímků.

## Data a obnova

Místní migrace 010–013 byly nejprve ověřeny v izolované QA PostgreSQL. Předmigrační `forge-35a8302fb573.dump` a závěrečný `forge-9b531d3f7606.dump` byly obnoveny v oddělených kontejnerech. Porovnání potvrdilo shodu XP ledgeru, výbavy, snapshotů, připojení, silových rekordů, Mystic historie a plánů Daily Hunt. Při kontrole integrací nebyl vytvořen nový snapshot. Web a API zůstaly na původních loopback adresách.

Detailní zdroje, licence a atribuce jsou v [ASSET_LICENSES.md](ASSET_LICENSES.md) a [MUSIC_CHAMBER.md](MUSIC_CHAMBER.md). Recovery a stav pokračování jsou v [NIGHTFALL_EXECUTION_LOG.md](NIGHTFALL_EXECUTION_LOG.md). Postupy rotace a datum expirace jsou v [CONNECTED_REALMS.md](CONNECTED_REALMS.md).
