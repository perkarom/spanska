# 🇪🇸 ¡Hola!

Ett roligt sätt för barn att lära sig sina **första spanska ord**. Appen är gjord för barn från ungefär 6 år: stora knappar, bilder och allt läses upp, så man behöver inte kunna läsa. Det är en webbapp som man installerar på mobilen och som fungerar utan internet.

**▶️ Öppna appen: https://perkarom.github.io/spanska/**

![Skärmbilder: startsidan, Lyssna, Läs med bild, Läs med svenskt ord och resultat med klistermärke](docs/skarmbilder.png)

> Det här är första versionen. Fler nivåer, 🧩 Bygg ordet, 💪 Svåra ord och flera spelare är på väg, se [PLAN.md](PLAN.md).

## Så övar man

Alla förklaringar finns också inne i appen under **👨‍👩‍👧 För vuxna → Så funkar det**.

| Nivå | Innehåll |
|---|---|
| 🐣 **Hej!** | hola, adiós, gracias, por favor … (12 ord) |
| 🔢 **Siffror** | uno till diez |
| 🎨 **Färger** | rojo, azul, verde … (11 färger) |
| 🐶 **Djur** | el perro, el gato, la vaca … (14 djur) |

Varje nivå har två delar med egna stjärnor och egen krona:

| Del | Vad händer |
|---|---|
| 👂 **Lyssna** | Kräver ingen läsning. Ett spanskt ord läses upp, och man trycker på rätt bild av fyra. I Hej!, som inte har bilder, läser appen upp tre svenska ord och markerar dem i tur och ordning. |
| 📖 **Läs** | För barn som kan läsa lite. Man ser en bild eller ett svenskt ord och väljer rätt spanskt ord av fyra. Första gången kommer bara bilder, där det finns. |

En omgång har **10 frågor**. Ord som övats minst kommer först. Under **👨‍👩‍👧 För vuxna** kan man välja 5, 10, 15 eller 20 frågor.

- **Bilder** svarar direkt. Är svaren **ord** läses ordet upp vid första trycket, och man svarar med **OK** eller genom att trycka på samma ord igen.
- Man har **två försök** per fråga. Efter två fel visas och läses rätt svar, och ordet kommer tillbaka senare i omgången.
- **Stjärnor:** räknas på rätt svar på första försöket. ⭐⭐⭐ kräver högst 1 fel per 10 frågor (alla rätt vid 5), ⭐⭐ minst 60 % rätt och ⭐ att man spelade klart.
- **🎁 Klistermärken:** ett nytt efter varje omgång, tills alla 41 är samlade.
- Appen följer mobilens mörka läge.

**👑 Krona:** efter 3 omgångar med ⭐⭐⭐ på samma del får den en krona, och appen föreslår en svårare. Inget låses, så man kan alltid välja **Spela ändå**. Omgångar på en del med krona räknas inte till dagens mål eller dagar i rad.

## Uppläsning och ljud

Orden läses upp med inspelade klipp: spanska från Spanien (rösten es-ES-ElviraNeural) och svenska (sv-SE-SofieNeural). Saknas ett klipp används telefonens egen röst.

- Tryck på frågan för att höra den igen. Vid en bild hörs det svenska ordet.
- Uppe till höger när man övar slår **🗣️/🤫** av och på uppläsningen, och **🔊/🔇** pipljuden.
- Alla klipp laddas ner i bakgrunden första gången appen öppnas med internet.

> På iPhone hörs inget ljud om ringknappen på sidan står på ljudlöst.

## Dagens mål

Under **👨‍👩‍👧 För vuxna** väljer man **10, 20, 30 eller 50** rätt svar per dag (förvalt är 20), eller **Av**.

**🔥 Dagar i rad:** varje dag då målet nås räknas. Utan mål räcker det med ett rätt svar under dagen.

## För vuxna

- dagens mål och antal frågor per omgång
- **dag för dag:** staplar för de senaste 14 dagarna, och vilka nivåer som körts varje dag
- alla nivåer med stjärnor och hur långt de har kommit mot kronan
- **Så funkar det**
- spara och hämta allt som fil, och börja om

## Installera på mobilen

**Android (Chrome)**
1. Öppna länken ovan i **Chrome**.
2. Tryck på **📲 Installera appen** på startsidan, eller **⋮ → Installera app**.

**iPhone/iPad (Safari eller Chrome)**
1. Öppna länken i **Safari** eller **Chrome**. Chrome kräver iOS/iPadOS 16.4 eller senare.
2. Tryck på **Dela** ⬆︎ och välj **Lägg till på hemskärmen**. I Chrome sitter Dela uppe till höger i adressfältet.

**Uppdateringar** hämtas automatiskt med internet: när appen startar, när den kommer fram på skärmen igen och var 15:e minut medan den är öppen. Den byter aldrig version mitt i en omgång. Längst ner på startsidan står om appen är uppdaterad.

## Spara och hämta

**💾 Spara** skapar en liten fil (`hola-ÅÅÅÅ-MM-DD.json`) som du kan lägga i Filer, Google Drive eller skicka till dig själv. **📥 Hämta** läser in den igen. Spara innan du tar bort appen eller byter telefon. På iPhone raderas allt när appen tas bort från hemskärmen.

## Integritet

Allt sparas bara på enheten (`localStorage`), och en sparad fil hamnar där du själv väljer. Appen skickar ingen data någonstans och har inga konton, ingen reklam och ingen spårning.

## Teknik

Vanlig HTML, CSS och JavaScript. Inga ramverk och inget byggsteg.

| Fil | Innehåll |
|---|---|
| `index.html` | Alla vyer (start, övning, resultat, album, för vuxna) |
| `style.css` | Utseende, ljust och mörkt läge |
| `words.js` | Nivåer och ord, bara data |
| `app.js` | Frågor, stjärnor, kronor, mål, uppläsning och installationsknapp |
| `sw.js` | Service worker: nätet först och cachen som reserv. Ljudklipp läses från cachen först |
| `audio/` | Inspelade klipp (mp3) |
| `tools/` | Skapar ljudklipp och ikoner, och testar allt |

### Köra lokalt

```bash
python3 -m http.server 8080
# öppna http://localhost:8080
```

### Testa

```bash
node tools/test.js
node -e 'const L = require("./app.js"); console.log(L.buildRound(L.COURSES[0], L.newPlayer()))'
```

### Lägga till ord

1. Lägg till ordet i `words.js` (formatet förklaras överst i filen).
2. Skapa ljudklippen med [edge-tts](https://github.com/rany2/edge-tts):
   ```bash
   python3 -m venv .venv && .venv/bin/pip install edge-tts   # första gången
   .venv/bin/python tools/make_audio.py
   ```
3. Kör `node tools/test.js`.

### Publicera en ny version

Appen publiceras med GitHub Pages från grenen `main`. Höj `CACHE` i `sw.js` och `APP_VERSION` i `app.js` till samma nummer, kör testet och pusha. Märker barnet något nytt: lägg till en post i `NEWS` i `app.js` (med `items` och `say`) och kör `tools/make_audio.py`.
