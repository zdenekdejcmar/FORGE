# Audio v FORGE

FORGE používá vlastní notové sekvence a syntézu. Krátké efekty vznikají ve Web Audio API. Hudební profily generují původní WAV v prohlížeči. Skladba má melodii, pomalejší bas, harmonický podtón a jemné rytmické akcenty podle profilu. Kód v `apps/web/src/features/audio/synthesis.ts` obsahuje celý zdroj.

**Nastavení → Cinematic Experience** zapíná alternativní lokální aranže a vítězné motivy. Večer a v noci může adaptivní přehrávač využít klidnější Nokturno. Importovaný Rockstar soundtrack má přednost. Zvuk a začátek počítání XP používají čas naplánovaný fanfárou. Náhled oslavy respektuje hlasitost, mute a omezení pohybu a nemění ledger.

Na dashboardu se při prvním vstupu v kartě zobrazí **Enter the Realm**. **Vstoupit se zvukem** jedním kliknutím odemkne zvuk a spustí hudbu při nastavené hlasitosti. **Vstoupit potichu** hudbu ponechá pozastavenou. Hudbu lze kdykoliv spustit tlačítkem **Přehrát**. Po obnově stránky přehrávač při rozběhnuté skladbě počká na další gesto a obnoví hudbu v aktuální lokaci, pokud zvuk a hudba zůstaly povolené.

Přehrávač zůstává při navigaci připojený. Adaptivní režim přechází mezi motivy Domů, šesti arén, Inventáře a Daily Hunt a původní a nový motiv přibližně 850 ms překrývá. Rychlá navigace používá krátkou prodlevu a při dalším přechodu ukončí předchozí doznívající zvuk. Tlačítko **Adaptivní** uzamkne aktuální skladbu a **Uzamčeno** vrátí adaptivní režim. **Hudební knihovna** obsahuje původní motivy, Nokturna a vlastní skladby a umožňuje nastavit vlastní motiv Rockstaru. Pojmenovaná rozbalovací nabídka u skladby spravuje režim, opakování, náhodné pořadí, efekty a soustředění. Vlastní import zůstává v místní IndexedDB.

Hudba a efekty mají samostatnou hlasitost. Mute tlumí oba kanály. Režim soustředění zastaví hudbu a potlačí nové efekty. Soukromé milníky mají samostatnou, výchozím nastavením vypnutou volbu. Zapnutí Soukromí přeruší právě znějící soukromé tóny.

Zvuk dokončení questu se plánuje po právě běžícím krátkém efektu. Při fanfáře se hudba ztlumí. Panel oznámí XP z odpovědi serveru, případný postup na další úroveň a nabízí přeskočení. Uživatel volí jemnou, standardní nebo velkolepou intenzitu. Reduced motion vypne animaci panelu.

Preference se ukládají do úložiště prohlížeče podle účtu. Vlastní nebo oprávněně používané soubory si uživatel přidává do lokálního IndexedDB. Přehrávač si při navigaci drží rozpracovanou stopu. Po reloadu obnoví volby a čeká na gesto. Přenesení knihovny mezi prohlížeči vyžaduje původní audio soubory.

Oficiální portál Hearthstone Game Data při kontrole neposkytl čitelné schéma. Oficiální oznámení potvrzuje API karet. Blizzard Video Policy popisuje použití materiálů ve videích a podmínky API omezují použití dat na schválenou aplikaci. Pro samostatný hudební přehrávač FORGE se autorizovaný zdroj Hearthstone audia nepodařilo doložit. [Hearthstone Game Data API](https://develop.battle.net/documentation/hearthstone/game-data-apis), [oznámení API karet Blizzardu](https://us.forums.blizzard.com/en/hearthstone/t/card-library-and-card-api-launched/8158), [podmínky Blizzard Developer API](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use), [Blizzard Video Policy](https://www.blizzard.com/en-gb/legal/687de033-8e0a-4d0f-beda-b48712cb387f/blizzard-video-policy).
