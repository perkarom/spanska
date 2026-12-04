# ¡Hola! – regler för Claude

Spansk ordapp för barn från ungefär 6 år. Vanlig HTML/CSS/JS, inget byggsteg. Gränssnitt, kommentarer och commits på svenska. Plan och beslut finns i `PLAN.md`.

## Gränser
- Skriv bara i det här repot. Systerapparna `gangertabell` och `plusminus` får läsas men aldrig ändras.
- Inga lås och ingen vuxenkod i den här appen.
- Ingen data får skickas någonstans. Allt sparas i `localStorage` (`hola-v1`).

## Varje ny version
1. Höj `APP_VERSION` i `app.js` och `CACHE` i `sw.js` till samma nummer.
2. Märker barnet något nytt: lägg till `{ v, items, say }` i `NEWS`, där `v` är den nya versionen.
3. Uppdatera `README.md` och **Så funkar det** i `index.html` i samma commit.
4. `.venv/bin/python tools/make_audio.py`, sedan `node tools/test.js`. Pusha aldrig med röda test.

## Ljudklipp
- `es_<id>` (Elvira), `sv_<id>` och fraser (Sofie), `nyhet_<v>`. Allt räknas upp av `allClips()`.
- Ändras texten till ett klipp som redan finns: kör `make_audio.py --force <namn>` **och** höj `AUDIO_CACHE` i både `app.js` och `sw.js`, annars behåller telefonerna det gamla klippet.
- Rösten Sofie uttalar "hurra" som ett fult ord. Använd det aldrig i upplästa texter.
- Enklare för enstaka klipp: ge frasen ett nytt namn i `PHRASES`. Då behöver `AUDIO_CACHE` inte höjas.

## Ord
- `id` ändras aldrig. Det är nyckel för både klipp och statistik.
- Artikel bara på substantiv, och i `art`, inte i `es`. Färger i grundform. Spanska från Spanien.
- Bilder som liknar varandra får samma `grp`, så hamnar de aldrig i samma fyrval. Varje nivå behöver minst 4 ord som inte krockar.

## Service worker
- Alla appar på `perkarom.github.io` delar cachelagring. Rensa bara cacher som börjar med `hola-`.
