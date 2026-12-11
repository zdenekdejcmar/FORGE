# Changelog

## The Living World

- Daily Hunt odděluje ranní protivníky od večerních vítězství a ukládá vděčnost, reflexi i týdenní raid. Bestiář a Síň vítězství čtou uložené výsledky.
- Osobní šablony a arény Asiru vznikají opakovatelnou inicializací. Uživatel může upravovat a archivovat své návrhy.
- Portrét zobrazuje aktivní titul a nasazený rám či emblém. Inventář a trofeje používají vlastní ilustrace a raritu.
- Adaptivní přehrávač přepíná témata lokací, tlumí hudbu při fanfáře a plánuje questovou oslavu i při překryvu se zvukem přijetí.
- RED ALERT přidal místní pauzu, volitelnou poznámku v relaci a kopírování kontextu. Volitelný WoW katalog zobrazuje skutečná data Battle.net. Rockstar přidal trendové grafy a ruční obnovu.

## Dragon Ascension

- Dnešní cesta přesune fokus a posun na hlavní misi při každém prokliku, včetně opakování se stejnou URL kotvou.
- Mystic — 1-1 je dostupný vedle silových rekordů, po načtení zakrytý. Historie, milníky a korekce se otevírají výslovně.
- Editor postavy upravuje identitu, umění profilu, sezónní symbol i znamení narození. Aktivní éra a její historie mají samostatný editor a soukromé reflexe.
- Golden Blade používá lokální OFL Cormorant Garamond, antické zlato, nové rámy a výraznější hierarchii trofejí, arén a herních hodnot.
- Connected Realms přidává čtecí adaptéry YouTube, Instagram a Discord s ruční synchronizací a přehledem Rockstar. Blizzard má explicitní obnovení dat.

## Obsidian UI

- Přidán společný shell s Domů, zmenšitelným sidebarem, mobilním menu, drobečkovou navigací a rychlými akcemi.
- Dashboard využívá dostupnou šířku, původní ilustraci draka a výrazné karty skutečných výkonů. Dnešní cesta odvozuje další krok z uložených dat.
- Šest arén má originální lokální ilustrace a přímé akce. Questy, přihlášení a prvotní průchod používají české instrukce.
- Postava, Statistiky, Achievementy, Nastavení a Integrace mají vlastní obrazovky. Stav služeb se řídí ověřenou dostupností.
- Výběr hlavní mise přes běžný denní endpoint ponechá zadaný check-in a soukromé hodnoty. Databázové schéma zůstává stejné.

## Immortal Realms · Release & Playtest

- Odemčené tituly, emblémy a rámečky lze nasadit na postavu. Aditivní migrace `005-equipment` ukládá výbavu k účtu.
- Starší soukromé hodnoty check-inů jsou dostupné v explicitně otevřeném detailu dne. Vyhledávání zahrnuje Warrior rekordy a vybrané názvy deníků Developer a Rockstar.
- Lokální PostgreSQL naslouchá na loopback portu. Osobní podpisový klíč byl změněn v ignorovaném prostředí po zjištění shody s veřejnou vývojovou šablonou.

## Immortal Realms · Chronicle & Intelligence

- Kronika sjednocuje historii XP, questů, rekordů, protivníků a uzavřených dnů s časovými, kategoriálními a arénovými filtry.
- Ctrl+K otevírá rychlé akce a hledání názvů questů a arén. Přesná vyhledávací fráze se posílá v těle požadavku.
- Privacy Mode zavírá otevřené soukromé části, které samostatně načítají chráněné hodnoty po přihlášení a výslovném otevření.
- Týdenní Markdown obsahuje souhrnné počty. JSON export ve výchozím stavu vynechává soukromé údaje. Úplná vlastní data mají samostatný potvrzený export.

## Immortal Realms · Immersive Experience

- Společný přehrávač nabízí pět syntetizovaných profilů, lokální import, playlist, oddělené hlasitosti, mute a režim soustředění.
- Skutečné dokončení questu automaticky porazí propojeného protivníka a atomicky připíše odměny. Opakované potvrzení stejného výsledku XP nepřidá.
- Questy, XP, level up, rekordy, protivníci, check-in a soukromé milníky mají herní odezvu. Inventář ukazuje tituly, emblém, rámeček a rekordové achievementy.

## Immortal Realms · Living Realms

- Dashboard a index arén zpřístupňují Mystic, Warrior, Developer, Rockstar, Sovereign a Discipline. Každá aréna má zapisovatelné a editovatelné deníky a přehled období.
- Developer vyhodnocuje předpoklady dovedností podle doložených výstupů, Rockstar grafuje ručně pořízené snímky metrik, Warrior výkony a tělesnou hmotnost, Discipline spánek. Sovereign agreguje částky podle měny.
- Mystic a Sovereign načítají soukromé deníky výslovným otevřením. Aditivní migrace `004-realms` přidává tabulku záznamů arén.

## Immortal Realms · Living Character

- Warrior získal trvalý panel rekordů, detail cviku, datovaný graf, opravy výkonů a achievement při překonání maxima. Kronika ukazuje události z téhož zdroje.
- Mystic získal soukromý tracker s ručním začátkem, korekcí, potvrzeným resetem, historií období a šesti idempotentními odznaky.
- Check-in nabízí historii, potvrzené uzavření dne a oddělené načítání soukromých údajů. Soukromý stav se od tohoto releasu nepoužívá pro nové odměny nebo momentum.
- Přidána aditivní migrace `003-living-character`. Existující záznamy ani jejich odměny se při migraci nepřepisují.
