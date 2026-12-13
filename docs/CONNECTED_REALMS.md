# Connected Realms

## The Living World

Rockstar zobrazuje trend jednotlivé metriky podle vlastních UTC snímků, uvedený zdroj a ruční obnovení. Ruční analytika zůstává v deníku Rockstar. Současně lze připojit [ASIRU Rockstar Arc EN](https://www.youtube.com/@ASIRURockstarArc) i [asiruofficial CZ](https://www.youtube.com/@asiruofficial). Původní připojení zůstává ve slotu EN. Oba sloty mají samostatnou autorizaci, historii, test, synchronizaci a místní odpojení. Stejné ID kanálu může obsadit jeden slot.

Volitelný panel WoW používá stávající serverové `BLIZZARD_CLIENT_ID` a `BLIZZARD_CLIENT_SECRET`. Nastav `FORGE_WOW_ENABLED=1`, `FORGE_WOW_OWNER_EMAIL` na vlastní přihlašovací účet a region `FORGE_WOW_REGION=eu` nebo `us`. Statické dotazy používají `static-eu`/ `static-us` a `en_GB`/ `en_US`. Pro vlastní Retail profil vyplň `FORGE_WOW_REALM` (slug), `FORGE_WOW_CHARACTER` (jméno) a restartuj API. Profil používá `profile-{region}`. Volitelné chráněné účtové údaje vyžadují zvláštní souhlas `wow.profile`, který tato integrace nezpracovává.

WoW panel umí hledat předmět, jeho médium, vzhled, kreaturu, médium jejího vzhledu a achievement včetně jeho média. Galerie nabízí předvolby a oblíbené položky na daném zařízení. Čerpá obrázky z ověřených hostitelů Battle.net. Profil má samostatná čtení profilu, snímků postavy a výbavy. Data zůstávají v paměti API 30 minut pro katalog a 5 minut pro profil. Obnova používá oficiální endpoint, chyby a rate limit mají bezpečný stav. [WoW Game Data API](https://develop.battle.net/documentation/world-of-warcraft/game-data-apis), [WoW Profile API](https://develop.battle.net/documentation/world-of-warcraft/profile-apis), [asset manifest](ASSET_LICENSES.md)

V **Integracích** vyber službu a otevři její průvodce. **Otestovat spojení** ověří přístup k datům. **Synchronizovat** zapíše jeden snímek za UTC den a obnoví přehled Rockstar. Rockstar zobrazuje stav při poslední synchronizaci každého zdroje, včetně času snímku. **Odpojit** vymaže místní připojení, OAuth tokeny a snímky dané služby. Přístup udělený v externím účtu můžeš odebrat také v jeho nastavení.

**Načíst živé údaje** zobrazí samostatný náhled metrik z připojené služby a čas načtení. Náhled se neukládá jako snímek. Pro aktualizaci uložených dat slouží **Obnovit metriky**. Rockstar upozorní na poslední uložený snímek starší 24 hodin. Historie YouTube zůstává dostupná při expiraci oprávnění v rámci běžné doby uchování. Discord porovnává poslední dva dostupné snímky a uvádí vrchol přibližného počtu členů ve zobrazené historii.

## Společné nastavení

1. Na nové nebo starší instalaci bez tabulek Connected Realms zazálohuj PostgreSQL a spusť `pnpm db:migrate --connected-realms-only`. Checkpoint Living World potřebné tabulky má.
2. Do ignorovaného `apps/api/.env` přidej `FORGE_CONNECTED_OWNER_EMAIL` s přihlašovací adresou svého již založeného účtu FORGE. Použij unikátní náhodný `JWT_SECRET`, minimálně 24 znaků.
3. Pro OAuth přidej `FORGE_CONNECTED_WEB_ORIGIN`, například `http://localhost:5173`, a `FORGE_INTEGRATION_KEY`. Pro klíč použij místní příkaz `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Ulož ho mimo Git a zálohuj odděleně od dumpu. Změna klíče vyžaduje novou autorizaci.
4. Použij stejný hostitelský název pro lokální web i API, například `localhost` na obou portech. Pro HTTPS provoz přednostně servíruj web i API z jednoho originu přes reverse proxy. OAuth cookie vyžaduje, aby web a API byly podle pravidel prohlížeče same-site. Nastav `VITE_API_BASE_URL` na adresu API, kterou skutečně používá prohlížeč. Na proxy zaznamenávej cestu bez query parametrů OAuth callbacku. Starší Instagram OAuth používá HTTPS callback. Serverový token používá odchozí HTTPS požadavky API na Meta.
5. Restartuj API. V Integracích zkontroluj stav. U služeb s OAuth autorizuj účet, který chceš zobrazit v Rockstar, a povol jen níže popsané scopes. U Instagramu se serverovým tokenem a u Discordu spusť test přístupu přímo.

OAuth state platí deset minut, váže se na jednorázovou cookie a je spotřebován před výměnou kódu. Google používá PKCE. Tokeny jsou šifrované AES-256-GCM a svázané s účtem a službou. Přehledy vrací stav, vybrané metriky a čas synchronizace. Snímky jsou dostupné v posledních 30 UTC dnech a API je průběžně promazává. Odpojení je okamžitě odstraní z aktivní databáze. Pro obnovu nebo archivaci dumpů respektuj také retenční podmínky služeb.

## YouTube · ASIRU — Rockstar Arc

1. V Google Cloud vytvoř vlastní projekt a povol **YouTube Data API v3** a **YouTube Analytics API**. Nastav Google Auth Platform, Branding, Audience a Data Access. Je-li aplikace v režimu Testing, přidej svůj Google účet mezi testovací uživatele.
2. V Clients vytvoř **Web application** a zaregistruj obě přesné URI. Pro EN použij `FORGE_YOUTUBE_REDIRECT_URI=http://localhost:3001/connected-realms/youtube/callback`, pro CZ `FORGE_YOUTUBE_CZ_REDIRECT_URI=http://localhost:3001/connected-realms/youtube-cz/callback`. Nastav sdílené `FORGE_YOUTUBE_CLIENT_ID` a `FORGE_YOUTUBE_CLIENT_SECRET`. Žádané scopes jsou `https://www.googleapis.com/auth/youtube.readonly` a `https://www.googleapis.com/auth/yt-analytics.readonly`.
3. Pokud Google vrací více vlastněných kanálů, nastav jejich stálá ID `UC…` jako `FORGE_YOUTUBE_EN_CHANNEL_ID` a `FORGE_YOUTUBE_CZ_CHANNEL_ID`. Po restartu autorizuj EN a CZ samostatně. V každém slotu spusť **Otestovat spojení** a **Synchronizovat**. V Rockstar ověř ID nebo název kanálu a datum zdroje. Odvolání sdíleného grantu u Google může ovlivnit spojení používající stejný Google účet a klienta. [Google Cloud Console](https://console.cloud.google.com/apis/credentials), [YouTube OAuth](https://developers.google.com/youtube/reporting/guides/authorization), [odvolání přístupu](https://myaccount.google.com/connections)

Data API čte počty kanálu a nejnovějších 20 nahrávek. Analytics API čte nepeněžní metriky v oknech 7, 30 a 90 dní a v navazujících předchozích oknech stejné délky. Starší snímky nadále zobrazí původní třicetidenní analýzu. V Rockstaru lze zobrazit oba kanály společně nebo vybrat jeden. Součty zahrnují pouze dostupné celoživotní počty obou kanálů. Retence vzorkuje tři nejnovější načtená videa. Poměr opakovaných přehrání části může přesáhnout 100 %. Thumbnail CTR ze Studia lze zaznamenat ručně. **Připojit k obsahovému projektu** otevře předvyplněný projekt s ID skutečného videa. [YouTube Data API](https://developers.google.com/youtube/v3), [reporty kanálu](https://developers.google.com/youtube/analytics/channel_reports), [pravidla uchovávání dat](https://developers.google.com/youtube/terms/developer-policies)

### Rotace sdíleného klientského secretu

1. Domluv termín s vlastníkem projektu. V Google Auth Platform otevři stávající klient `FORGE Web` a předem zmapuj použití obou případných secretů včetně staršího dema. Google podporuje dva secrety na klienta. Pokud jsou oba sloty obsazené, rozhodne vlastník po kontrole závislostí, který secret lze uvolnit.
2. Přidej nový secret ke stejnému klientovi, ulož ho přímo do správce tajných údajů a aktualizuj `FORGE_YOUTUBE_CLIENT_SECRET` v ignorovaném `apps/api/.env` a v dalších domluvených instalacích. Použij stávající Client ID, callbacky a `FORGE_INTEGRATION_KEY`.
3. Restartuj lokální API. V obou slotech ověř správný kanál, obnovu existujícího OAuth tokenu novým secretem a následný test a synchronizaci. Pokud Google odmítne grant, znovu autorizuj jen dotčený slot. Při chybě oprav konfiguraci nebo krátce obnov předchozí konfiguraci po dohodě s vlastníkem.
4. Po ověření obou slotů a všech závislých instalací bez prodlení deaktivuj odhalený secret a poté odstraň jeho nepotřebné kopie. [Google OAuth client secret rotation](https://support.google.com/cloud/answer/15549257?hl=en)

## Instagram · asiru_official

Pro vlastní účet s tokenem systémového uživatele použij `scripts/instagram-server-token.ps1` s parametry `-AppId`, `-SystemUserId`, `-AccountId` a `-Username`. Do maskovaného dialogu vlož token a Meta App Secret ze stejné aplikace. Dialog ověří platnost a expiraci přes `/debug_token`, povolí čtecí oprávnění `instagram_basic` a `instagram_manage_insights` a ověří přesné ID i uživatelské jméno účtu. Meta může vrátit ID systémového uživatele vázané na aplikaci. Toto ID se může lišit od ID v Business Settings. Číselný kód a subkód chyby se zobrazí samostatně od HTTP stavu. [Meta Debug Token](https://developers.facebook.com/docs/graph-api/reference/debug_token/) · [ID systémových uživatelů](https://developers.facebook.com/docs/business-management-apis/system-users/create-retrieve-update/)

Šifrovaný záznam uloží dialog do `FORGE_INSTAGRAM_SERVER_CREDENTIALS` v ignorovaném `apps/api/.env` pomocí stávajícího `FORGE_INTEGRATION_KEY`. Po restartu API spusť **Otestovat spojení** a **Synchronizovat** na běžném lokálním webu. Rockstar zobrazuje počet sledujících a příspěvků, dosah a zhlédnutí za sedm dokončených UTC dní a dostupné metriky obsahu. Aktuální ověřený token končí **11. 2. 2027 ve 14:56 SEČ**. Obnovu naplánuj nejpozději na **4. 2. 2027** a pro výměnu zopakuj postup v dialogu. Při úplném odpojení odstraň také šifrovaný záznam z lokálního prostředí. [Meta Instagram Insights](https://developers.facebook.com/documentation/instagram-platform/insights)

### Rotace Meta App Secretu

1. Domluv krátké servisní okno s vlastníkem aplikace. Zmapuj všechny instalace a úlohy používající App Secret, případné webhooky a systémového uživatele s přiřazeným účtem. Předem ověř obnovitelnou zálohu a přístup k Meta App Dashboard a Business Settings. Současný `FORGE_INTEGRATION_KEY` ulož odděleně od dumpu.
2. Vlastník po dohodě resetuje App Secret v **Meta App Dashboard → App Settings → Basic → Show → Reset**. Počítej s okamžitým výpadkem požadavků podepsaných starým secretem. Novou hodnotu ulož do správce tajných údajů a vlož ji jen do lokálního dialogu. [Reset App Secret](https://developers.facebook.com/docs/threat-exchange/FAQ#how-do-i-change-my-app-secret) · [Meta Secure Graph API Requests](https://developers.facebook.com/docs/graph-api/guides/secure-requests)
3. Zkus v dialogu ověřit současný systémový token s novým App Secretem. Pokud je přístup neplatný, vlastník vydá nový časově omezený token pro stejnou aplikaci, systémového uživatele a účet, pouze s uvedenými čtecími oprávněními. Dialog znovu ověří identitu, oprávnění, expiraci a čtení Insights. [Meta správa tokenů systémových uživatelů](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/)
4. Restartuj API, spusť živý test a synchronizaci Instagramu a v Rockstaru ověř účet i metriky. Ověř další instalace a případné webhooky. Pokud vznikl nový token, odvolej nahrazený token až po ověření náhrady. Aktualizuj upozornění podle nové expirace.

### Stávající OAuth přes Instagram Login

1. Tento postup platí pro aplikace, ve kterých už je dostupné **API setup with Instagram login**. Pokud Meta vyžádá roli Instagram Tester, přidej ji pro profesionální profil a přijmi pozvánku z přihlášeného instagramového účtu. Nové aplikace používají Unified Login. Pro tento lokální účet je určen výše popsaný serverový token. [Postup migrace Meta](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/migration-guide)
2. V **Business login settings** zaregistruj přesnou HTTPS adresu vlastního API zakončenou `/connected-realms/instagram/callback`. Zapiš ji jako `FORGE_INSTAGRAM_REDIRECT_URI`, Instagram App ID jako `FORGE_INSTAGRAM_APP_ID` a Instagram App Secret jako `FORGE_INSTAGRAM_APP_SECRET`. Nastav `FORGE_INSTAGRAM_API_VERSION` na podporovanou verzi z portálu ve formátu `vNN.N`.
3. Povol `instagram_business_basic` a `instagram_business_manage_insights`, restartuj API, uděl souhlas k vlastnímu profesionálnímu profilu a spusť test i synchronizaci. Při odvolání oprávnění spravuj připojené aplikace přímo v Instagramu. [Meta Developer Dashboard](https://developers.facebook.com/apps/), [Business Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login), [přehled Insights](https://developers.facebook.com/documentation/instagram-platform/insights)

Adaptér čte profil, profilovou fotografii, až 12 příspěvků a Reels s dostupnými náhledy a Insights až pěti položek. Dosah, zhlédnutí, uložení a sdílení se zobrazí jen tehdy, když služba vrátí hodnotu. Načtení probíhá se stávajícími čtecími oprávněními. Fotografie a miniatury se načítají z ověřených domén CDN Meta. Odkazy CDN mohou po čase přestat fungovat. Meta může údaje Insights zpracovávat se zpožděním i při živém náhledu. [Profil](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/) · [Obsah a náhledy](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media) · [Dostupnost metrik](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights)

### Lokální HTTPS pro Instagram

Lokální Instagram používá samostatný HTTPS web na `https://localhost:5174`. OAuth v Meta zaregistruj s přesnou adresou `https://localhost:5174/connected-realms/instagram/callback` a ověř, že ji portál přijme. V `apps/api/.env` nastav následující hodnoty spolu s údaji Instagram aplikace. Existující `FORGE_CONNECTED_WEB_ORIGIN` a oba YouTube callbacky dál používá běžný web. [Příklad Meta s API v27.0](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started), [přesná shoda OAuth URI](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login)

```dotenv
FORGE_INSTAGRAM_WEB_ORIGIN=https://localhost:5174
FORGE_INSTAGRAM_REDIRECT_URI=https://localhost:5174/connected-realms/instagram/callback
FORGE_INSTAGRAM_API_VERSION=v27.0
```

1. Spusť API na `127.0.0.1:3001` a běžný HTTP web podle stávajícího nastavení. Z kořene projektu spusť `powershell -NoProfile -File scripts/instagram-local-https.ps1`. Skript potřebuje OpenSSL a `pnpm`, vytvoří třicetidenní certifikát pro `localhost` v ignorovaném `.tmp/instagram-https` a zapne HTTPS pouze na loopbacku. Pro tento web nastaví `VITE_API_BASE_URL=/api`. API požadavky i OAuth callback přeposílá přes stejný HTTPS origin, takže zabezpečená OAuth cookie dorazí ke callbacku.
2. Pro místní Chromium nebo Edge použij samostatný profil a při jeho spuštění předej `--ignore-certificate-errors-spki-list=<veřejný SPKI pin ze skriptu>`. Tato výjimka platí pro konkrétní lokální certifikát. Při nepoužívání profilu jej zavři. Klíč certifikátu a prohlížečový profil uchovávej mimo Git.
3. Na `https://localhost:5174/integrations#instagram` se přihlas jako vlastník FORGE a autorizuj `@asiru_official` až po registraci URI v Meta. Pro novou autorizaci YouTube EN a CZ dál používej stávající HTTP web a jeho zaregistrované callbacky.

## Discord · Asiru Army

1. V Developer Portal vytvoř bot aplikaci. V Installation zapni **Guild Install**, přidej scope `bot` a oprávnění nastav na 0. Privilegované Gateway Intents ponech vypnuté. Přes oficiální instalační odkaz přidej bota na svůj server.
2. Do ignorovaného prostředí zapiš token z karty Bot jako `FORGE_DISCORD_BOT_TOKEN` a `FORGE_DISCORD_GUILD_ID=838871869989322762`. Restartuj API.
3. Otestuj spojení, spusť synchronizaci a ověř název Asiru Army v Rockstar. Hodnoty členů a online přítomnosti jsou aproximace. Po místním odpojení lze bota odstranit v nastavení Discord serveru. [Discord Developer Portal](https://discord.com/developers/applications), [Get Guild](https://docs.discord.com/developers/resources/guild#get-guild)

## Blizzard · Hearthstone

Použij klienta Battle.net ve vlastním `apps/api/.env` s `BLIZZARD_CLIENT_ID` a `BLIZZARD_CLIENT_SECRET`. **Ověřit stav cache** čte existující adaptér. **Synchronizovat** provede nový dotaz s respektováním čekání po chybě. Profil klienta se ověřuje grantem Client Credentials, který připojuje instalaci FORGE ke Game Data API. V nastavení kampaně lze vypnout zobrazení sezónní karty. Pro úplné odpojení odeber oba lokální parametry a restartuj API. [Battle.net Developer Portal](https://develop.battle.net/access/clients), [Blizzard Developer API Terms](https://www.blizzard.com/en-us/legal/a2989b50-5f16-43b1-abec-2ae17cc09dd6/blizzard-developer-api-terms-of-use)
