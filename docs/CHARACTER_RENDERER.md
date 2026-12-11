# Living Character Viewer

Dashboard, Postava a Inventář sdílejí komponovaný portrét. Nasazený titul pochází z uložené výbavy, případně z profilu. Inventář zobrazuje stav jednotlivých slotů, úroveň, XP a éru. Odměny zůstávají odemčené podle dosavadního ledgeru a záznamů silových rekordů. Datum se zobrazuje u událostí s doloženým timestampem.

Portrét je statický základ. Funkční 2D kosmetika mění kolem obrázku zlatý rám a přidává emblém na trup, pokud je příslušný předmět skutečně nasazený. Nasazený titul se mění na jmenovce. Výměna zbroje, částí těla a zbraní vyžaduje zarovnané vrstvy.

## Asset brief pro rozšíření

- Master 1024 × 1536, plná výška postavy, průhledné vrstvy ve společném rozlišení. Stálá silueta, kamera, perspektiva, póza, osvětlení a poloha chodidel.
- Oddělené vrstvy pro základ, hlavu, přilbu, hrudník, ramena, rukavice, nohy, boty, hlavní i vedlejší ruku, plášť a auru. Každá položka má ID slotu, verzi a vrstvu s názvem shodným s manifestem.
- Exportovat samostatný plochý náhled pro položky bez vrstvy a pro pomalé zařízení. Vrstvy zahrnout až po kontrole překryvu se všemi kompatibilními částmi.

Pro P2 může Three.js načíst originální nebo výslovně licencovaný glTF základ a modulární komponenty se stejnou kostrou a pojmenovanými body připojení. Přepnutí slotu vymění mesh, bez WebGL zůstane plně přístupný současný viewer. Ovládání kamery musí zahrnovat klávesnici, volbu návratu a respektování omezeného pohybu. Výkon pochází až z měření skutečného mobilního prototypu. Současný checkpoint 3D renderer neobsahuje.
