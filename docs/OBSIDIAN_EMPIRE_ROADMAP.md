# The Obsidian Empire

## Současný stav

Citadela je vstup do skutečných modulů FORGE. Má ilustrované místnosti s trvalými ID a samostatnou mapu šesti oblastí. Zbrojnice a útočiště společníků používají stejný inventář. Hudební komnata otevírá stávající lokální knihovnu. Síň slávy a Síň síly odkazují na uložené achievementy a silové záznamy.

Mapa používá identifikátory specializovaných arén a vlastní přiřazení arén questů. Úroveň a XP vycházejí z ledgeru. Souhrn ukazuje počet aktivních questů a dnešních otevřených střetů Daily Hunt. Je dostupný pouze přihlášenému vlastníkovi a režim soukromí jeho zobrazení vypíná. Pečeť na bráně se aktivuje nasazením emblému odemčeného prvním potvrzeným vítězstvím. Náhled uzamčené výzdoby je dočasný a nevytváří záznam o vlastnictví.

Character Chamber načítá WebGL scénu při otevření. Nastavení vzhledu a referenční fotografie patří danému účtu a ukládají se v prohlížeči. 3D model má samostatná uchycení vybraných předmětů. Výbavu ve scéně určuje skutečný stav inventáře.

## Další etapa

1. Přidej ke stabilním ID stávajících oblastí samostatnou vizuální a zvukovou identitu. Pro první prostorovou místnost použij stejný postup odvozený z ledgeru, stejné odkazy a přístupné ovládání jako na mapě.
2. Slož Síň trofejí ze získané výbavy, společníků, potvrzených achievementů, rekordů a skutečných dokončených projektů. Každý exponát odkazuje na původní záznam. Soukromá data se načítají v příslušném přihlášeném modulu.
3. Rozšiř katalog protivníků a historii setkání nad stávajícím Daily Hunt. Před přidáním vícestupňových bossů odděl prezentaci boje od potvrzování výsledku a otestuj opakování požadavků.
4. Pro vlastní achievementy přidej samostatné definice a pravidla. Historické vyhodnocení začni náhledem s auditovatelnými podklady. Odměnu přiděluj při potvrzení jediným zápisem do ledgeru.
5. Začni jednou prostorovou místností s prvky obsluhovatelnými klávesnicí. Pro mobil a zařízení bez WebGL použij ilustrovaný pohled se stejnými odkazy.

## Assety a limity

Pro přesnější ručně modelovaný obličej jsou potřeba dobrovolně dodané reference a originální hlava s licencí pro projekt. Inventář vyžaduje další samostatné modely výbavy, společníků a protivníků. Kvalitní soundtrack potřebuje původní nahrávky nebo licencované lokální importy. Původ a podmínky assetů eviduje [ASSET_LICENSES.md](ASSET_LICENSES.md).

Procedurální 3D model používá kloubové objekty. Přechod na rigované modely vyžaduje sjednotit měřítko, názvy uchycení a animace. Stávající lazy-load, limit rozlišení, úspora mimo záběr, omezený pohyb a 2D režim zůstávají výchozím bodem pro měření výkonu.
