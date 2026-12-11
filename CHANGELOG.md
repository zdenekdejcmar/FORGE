# Changelog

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
