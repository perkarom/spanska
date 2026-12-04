# ¡Hola! – plan

Status: **steg 2 (första versionen) är byggd.** Väntar på test i mobilen före steg 3. Förslag A och B är godkända.

## 1. Beslut

**A. Vad är "Lyssna" i 🐣 Hej!, när det inte finns några bilder?**
Lyssna betyder annars "välj rätt *bild*", men *hola/adiós* skulle båda bli 👋.
→ *Beslut:* barnet hör det spanska ordet och väljer bland fyra **svenska** ord, som läses upp när man trycker på dem.

**B. Hur svarar ett barn som inte kan läsa, när valen är ord?**
Trycket kan inte både läsa upp ordet och svara.
→ *Beslut:* **bilder** svarar direkt på ett tryck. **Ord** läses upp och markeras vid första trycket. Barnet svarar med den stora **OK**-knappen eller genom att trycka på samma ord igen.


### Beslutat efter första testet: två delar per nivå
Omgångarna blev svåra när de gick över från bilder till text. Därför har varje nivå nu **👂 Lyssna** (bara ljud och bilder) och **📖 Läs** (Bild till ord och Översätt), med egna stjärnor och egen krona (`djur` och `djur_las`). I Hej! läses tre svenska svar upp och markeras. Detta ersätter "Val av typ per omgång" i avsnitt 5. Bygg ordet kommer att höra till 📖 Läs.

### Beslutat: inga lås
- Nivåer med 👑 låses aldrig, och alla nivåer går alltid att spela.
- Ingen vuxenkod. **Börja om** skyddas av en vanlig bekräftelsefråga.
- Ett tryck på en 👑-nivå ger rutan "Du kan redan det här!" med valen **Prova svårare**, **🧩 Bygg ordet** och **Spela ändå**. Förslaget läses upp.
- Vanliga omgångar på en 👑-nivå räknas inte till dagens mål och 🔥, som i systerapparna. Bygg ordet räknas.
- 🧩 Bygg ordet visas först när nivån har 👑, enligt ditt tidigare beslut.

## 2. Filer

| Fil | Innehåll | Utgår från |
|---|---|---|
| `index.html` | Vyer: start, övning, resultat, album, spelare, ändra spelare, för vuxna | plusminus + spelarvyerna från Gångerkungen |
| `style.css` | Samma former och mörkt läge, egen färg (varm röd/gul) | plusminus |
| `words.js` | `LEVELS` och `WORDS`, bara data | ny |
| `app.js` | Logik (kan köras i Node) och sedan UI | båda |
| `sw.js` | Service worker | båda, se avsnitt 7 |
| `manifest.webmanifest`, `icons/` | Egen ikon: pratbubbla med "¡Hola!" | båda |
| `audio/` | `es_<id>.mp3`, `sv_<id>.mp3`, fraser, `nyhet_<v>.mp3` | plusminus |
| `tools/make_audio.py` | Skapar klipp som saknas | ny |
| `tools/test.js` | Testar logik, ordlista och att alla klipp finns | ny |
| `README.md`, `CLAUDE.md`, `docs/skarmbilder.png` | Samma upplägg som systerapparna | båda |

`words.js` ligger för sig så att nya ord inte kräver ändringar i logiken. `require("./app.js")` fungerar ändå som i systerapparna.

Namnet ligger i `APP_NAME` i `app.js`. Utan byggsteg måste det även stå i `manifest.webmanifest` och `<title>`. `tools/test.js` kontrollerar att alla tre är lika.

## 3. Ord och nivåer

```js
{ id: 'leon', art: 'el', es: 'león', sv: 'lejon', pic: '🦁', level: 'djur' }
{ id: 'rojo', art: '',   es: 'rojo', sv: 'röd',   pic: { color: '#e53935' }, level: 'farg', grp: 'rodorange' }
{ id: 'tres', art: '',   es: 'tres', sv: 'tre',   pic: { num: 3 }, level: 'n10' }
{ id: 'adios', art: '',  es: 'adiós', sv: 'hej då', pic: null, level: 'hej' }
```

- `id` är bara a–z och `_`, unikt, och ändras aldrig. Det är nyckel för både klipp och statistik.
- `es` är **utan** artikel. Det visade och upplästa ordet är `art + ' ' + es`. Bygg ordet använder bara `es`.
- `art` är `el`, `la`, `los`, `las` eller tomt.
- `pic` är en emoji, `{color}` (ritad ruta), `{num}` (siffra och prickar i femgrupper) eller `null`.
  Färgerna ritas med CSS, eftersom det inte finns någon rosa eller grå emojiruta.
- `grp` är en förväxlingsgrupp. Två ord med samma `grp` kommer **aldrig** i samma fyrval.

En nivå är `{ id, icon, title, sub, c }`. En ny nivå läggs till som en rad där plus ord i `WORDS`. Korta meningar passar i samma format (`art: ''`, `pic: null` eller emoji).

## 4. Ordlistor (105 ord)

Ord med 🧩 går att använda i Bygg ordet (högst 6 bokstäver, inget mellanslag).

### 🐣 Hej! `hej` – 12 ord, utan bild
| Spanska | Svenska | 🧩 | grp |
|---|---|---|---|
| hola | hej | 🧩 | halsa |
| adiós | hej då | 🧩 | |
| sí | ja | 🧩 | |
| no | nej | 🧩 | |
| gracias | tack | | |
| por favor | snälla | | artig |
| de nada | varsågod | | artig |
| perdón | förlåt | 🧩 | |
| buenos días | god morgon | | |
| buenas noches | god natt | | |
| ¿qué tal? | hur är läget? | | halsa |
| muy bien | mycket bra | | |

### 🔢 Siffror 1–10 `n10` – 10 ord
| Spanska | Svenska | 🧩 | grp |
|---|---|---|---|
| uno | ett | 🧩 | |
| dos | två | 🧩 | |
| tres | tre | 🧩 | |
| cuatro | fyra | 🧩 | |
| cinco | fem | 🧩 | |
| seis | sex | 🧩 | |
| siete | sju | 🧩 | |
| ocho | åtta | 🧩 | |
| nueve | nio | 🧩 | |
| diez | tio | 🧩 | |

### 🎨 Färger `farg` – 11 ord
| Spanska | Svenska | 🧩 | grp |
|---|---|---|---|
| rojo | röd | 🧩 | rodorange |
| azul | blå | 🧩 | |
| verde | grön | 🧩 | |
| amarillo | gul | | |
| naranja | orange | | rodorange |
| morado | lila | 🧩 | rosalila |
| rosa | rosa | 🧩 | rosalila |
| marrón | brun | 🧩 | |
| negro | svart | 🧩 | |
| blanco | vit | 🧩 | gravit |
| gris | grå | 🧩 | gravit |

### 🐶 Djur `djur` – 14 ord
| Spanska | Svenska | Bild | 🧩 | grp |
|---|---|---|---|---|
| el perro | hund | 🐶 | 🧩 | |
| el gato | katt | 🐱 | 🧩 | |
| el caballo | häst | 🐴 | | |
| la vaca | ko | 🐮 | 🧩 | |
| el cerdo | gris | 🐷 | 🧩 | |
| el pato | anka | 🦆 | 🧩 | |
| el pez | fisk | 🐟 | 🧩 | |
| el león | lejon | 🦁 | 🧩 | |
| el elefante | elefant | 🐘 | | |
| el mono | apa | 🐵 | 🧩 | |
| el conejo | kanin | 🐰 | 🧩 | |
| la rana | groda | 🐸 | 🧩 | |
| el ratón | mus | 🐭 | 🧩 | |
| la abeja | bi | 🐝 | 🧩 | |

### 🍎 Mat `mat` – 14 ord
| Spanska | Svenska | Bild | 🧩 | grp |
|---|---|---|---|---|
| la manzana | äpple | 🍎 | | rodrund |
| el plátano | banan | 🍌 | | |
| la fresa | jordgubbe | 🍓 | 🧩 | |
| la pera | päron | 🍐 | 🧩 | |
| el limón | citron | 🍋 | 🧩 | |
| la sandía | vattenmelon | 🍉 | 🧩 | |
| el tomate | tomat | 🍅 | 🧩 | rodrund |
| la zanahoria | morot | 🥕 | | |
| el pan | bröd | 🍞 | 🧩 | |
| el queso | ost | 🧀 | 🧩 | |
| el huevo | ägg | 🥚 | 🧩 | |
| la leche | mjölk | 🥛 | 🧩 | |
| el helado | glass | 🍦 | 🧩 | |
| la galleta | kaka | 🍪 | | |

Apelsin (*la naranja*) är inte med, eftersom ordet är detsamma som färgen.

### 👨‍👩‍👧 Familj `familj` – 7 ord
| Spanska | Svenska | Bild | 🧩 | grp |
|---|---|---|---|---|
| la mamá | mamma | 👩 | 🧩 | |
| el papá | pappa | 👨 | 🧩 | |
| el bebé | bebis | 👶 | 🧩 | |
| el abuelo | farfar, morfar | 👴 | 🧩 | gammal |
| la abuela | farmor, mormor | 👵 | 🧩 | gammal |
| el niño | pojke | 👦 | 🧩 | barn |
| la niña | flicka | 👧 | 🧩 | barn |

Medvetet kortare än 10 ord. *Hermano/hijo* är inte med, och inte heller *la familia*, eftersom mamma och pappa syns på den bilden.

### 👕 Kläder `klader` – 13 ord
| Spanska | Svenska | Bild | 🧩 | grp |
|---|---|---|---|---|
| la camiseta | t-shirt | 👕 | | |
| el pantalón | byxor | 👖 | | |
| el vestido | klänning | 👗 | | |
| el abrigo | kappa | 🧥 | 🧩 | |
| la gorra | keps | 🧢 | 🧩 | huvud |
| el sombrero | hatt | 🎩 | | huvud |
| el zapato | sko | 👞 | 🧩 | fot |
| la bota | stövel | 👢 | 🧩 | fot |
| los calcetines | strumpor | 🧦 | | |
| los guantes | handskar | 🧤 | | |
| la bufanda | halsduk | 🧣 | | |
| las gafas | glasögon | 👓 | 🧩 | |
| la mochila | ryggsäck | 🎒 | | |

### 🏠 Hemma `hemma` – 14 ord
| Spanska | Svenska | Bild | 🧩 | grp |
|---|---|---|---|---|
| la casa | hus | 🏠 | 🧩 | |
| la puerta | dörr | 🚪 | 🧩 | |
| la cama | säng | 🛏️ | 🧩 | mobel |
| el sofá | soffa | 🛋️ | 🧩 | mobel |
| la silla | stol | 🪑 | 🧩 | |
| la llave | nyckel | 🔑 | 🧩 | |
| el libro | bok | 📖 | 🧩 | |
| el reloj | klocka | ⏰ | 🧩 | |
| el teléfono | telefon | ☎️ | | |
| la tele | tv | 📺 | 🧩 | |
| la ducha | dusch | 🚿 | 🧩 | bad |
| la bañera | badkar | 🛁 | 🧩 | bad |
| la cuchara | sked | 🥄 | | |
| las tijeras | sax | ✂️ | | |

### 🧮 Siffror 11–20 `n20` – 10 ord
Egen ikon, så att nivån inte ser ut som 1–10.

| Spanska | Svenska | 🧩 | grp |
|---|---|---|---|
| once | elva | 🧩 | |
| doce | tolv | 🧩 | |
| trece | tretton | 🧩 | |
| catorce | fjorton | | |
| quince | femton | 🧩 | |
| dieciséis | sexton | | |
| diecisiete | sjutton | | |
| dieciocho | arton | | |
| diecinueve | nitton | | |
| veinte | tjugo | 🧩 | |

### 🎲 Blandat `mix`
Ord från alla nivåer där barnet har spelat klart minst en omgång, så att det inte kommer ord barnet aldrig hört. Har barnet inte spelat någon nivå används alla ord. 

## 5. Övningar

| Typ | Visas och hörs | Svar | Ord |
|---|---|---|---|
| 🎧 Lyssna | spanska ordet läses upp | 4 bilder (i Hej!: 4 svenska ord) | alla |
| 🖼️ Bild till ord | bild | 4 spanska ord | bara med `pic` |
| 🇸🇪→🇪🇸 Översätt | svenska ordet, visat och uppläst | 4 spanska ord | alla |
| 🧩 Bygg ordet | bild (i Hej!: svenska ordet), och *el gato* läses upp | bokstavsknappar | högst 6 bokstäver, nivån har 👑 |

**Val av typ per omgång**
- Första omgången på en nivå: först Lyssna, sedan Bild till ord. I Hej! bara Lyssna.
- Därefter cirka 40 % Lyssna, 30 % Bild till ord och 30 % Översätt, med de lättare först. I Hej! hälften Lyssna och hälften Översätt.
- 💪 Svåra ord och 🎲 Blandat använder samma fördelning. Ord utan bild får aldrig en bildfråga, inte heller där.
- Samma ord kommer inte två gånger i rad, och alla ord på nivån används innan något upprepas.

**Fyrvalet**
De tre fel alternativen tas från samma nivå som rätt ord, även i Blandat och Svåra ord. Alla fyra har olika `grp`, bild, svenska och spanska.

**Försök**
Två per fråga. Efter första felet tonas det valda alternativet ner och ordet läses upp igen. Efter andra visas och läses rätt svar, och ordet kommer tillbaka 3 frågor senare, en gång.

**Bygg ordet**
Ordets bokstäver plus 2 extra, blandade, med accenter på egna knappar (á é í ó ú ñ). ⌫ tar bort den sista. Svaret rättas när alla rutor är fyllda. Accentfel räknas som fel, men extrabokstäverna är aldrig samma bokstav med eller utan accent. Nivån får egna 🧩-stjärnor men ingen andra krona.

**💪 Svåra ord**
Samma formel som i Gångerkungen på de 5 senaste svaren: grund 1, +3 per fel, −0,4 per rätt, +2 om snittet är över 6 sekunder, lägst 0,3. Skillnader:
- Tiden räknas från att **klippet har talat klart**, annars blir alla ljudfrågor "långsamma".
- Bara ord barnet har mött är med. Knappen syns när barnet mött minst 10 ord.
- Bara första försöket räknas som rätt eller fel.
- Bygg ordet räknas som rätt eller fel, men tiden räknas inte.

## 6. Sparad data

`localStorage`-nyckel `hola-v1`. Spelare finns i formatet från första versionen, så att inget behöver flyttas när spelarvyn kommer i steg 3.

```js
{
  players: [{
    id, name, avatar,
    words: { gato: { right, wrong, avgMs, recent: [1,0,1] } },
    best: { djur: 3 },        // bästa stjärnor
    perfect: { djur: 2 },     // omgångar med ⭐⭐⭐, 3 = 👑
    build: { djur: 2 },       // bästa stjärnor i Bygg ordet
    stickers: { '🐶': 1 },
    goal, daily, days, goalDays, streakDays, bestStreak,
    roundLen, seenNews
  }],
  current, sound, speak  // gemensamt för telefonen
}
```

- `days[datum].g` sparar `{ l: nivå, m: 'mix'|'hard'|'build'|undefined, c, n, s }` för dag för dag.
- Stjärnor, krona, klistermärken (41), frågor per omgång (5/10/15/20, förvalt 10) och mål (av/10/20/30/50 rätt, förvalt 20) är som i plusminus. Inga mål i minuter och ingen tidsutmaning.
- Spara-filen heter `hola-namn-ÅÅÅÅ-MM-DD.json` och innehåller en spelare. Hämta rensar okända ord och nivåer.

## 7. Ljud och offline

**Klipp:** 105 `es_` (Elvira), 105 `sv_` (Sofie) och cirka 60 svenska fraser, totalt runt 270. Med samma storlek som i plusminus (cirka 20 kB per klipp) blir det 5–6 MB. `sv_`-klippen fanns inte i specen men behövs, eftersom Översätt läser upp det svenska ordet.

**`tools/make_audio.py`** läser orden och fraserna via Node, hoppar över klipp som finns, försöker igen när edge-tts krånglar och listar det som saknas. `--force <namn>` gör om ett klipp. edge-tts läggs i `.venv/`, som inte följer med i repot.

**Uppspelning:** samma kö som i plusminus, så att inget klipps av. Saknas ett klipp används telefonens röst (`es-ES` eller `sv-SE`).

**Service worker:** nätet först, som i systerapparna, med två skillnader:
1. **Alla klipp laddas ner i bakgrunden** efter installationen. Plusminus sparar bara klipp som redan har spelats, men här går övningarna inte att göra utan ljud. Klippen får en egen cache (`hola-audio-v1`) som läses först, så att en ny version inte laddar ner allt igen. Görs ett befintligt klipp om höjs den siffran.
2. **Bara egna cacher rensas** (`hola-…`).

⚠️ **Fel i systerapparna:** alla appar på `perkarom.github.io` delar cachelagring, och `sw.js` i båda raderar *alla* cacher utom sin egen. När Gångerkungen uppdateras försvinner alltså offline-versionen av Julias app, och skulle göra det för ¡Hola! också.
- Här: appen kontrollerar vid start (med internet) att allt finns sparat och hämtar det som saknas.
- Där: en rad i vardera `sw.js` behöver ändras, `k !== CACHE` → `k.startsWith('gangertabell-') && k !== CACHE` (respektive `plusminus-`). Det gör deras egna sessioner.

## 8. Arbetsgång

**Steg 2 – första versionen**
Hej!, Siffror 1–10, Färger och Djur med Lyssna, Bild till ord och Översätt. Stjärnor, kronor, mål, 🔥, klistermärken, För vuxna, installation, uppdatering och ljud finns med. En spelare utan namn. Även `CLAUDE.md` och en första README. Sedan skapas `perkarom/spanska` (publikt) med GitHub Pages, och du testar i mobilen.

**Steg 3 – resten**
Mat, Familj, Kläder, Hemma, Siffror 11–20, Blandat, Bygg ordet, Svåra ord och flera spelare. README med skärmbilder.

**Före varje push** körs `node tools/test.js`:
- unika `id`, giltiga artiklar, och minst 4 förväxlingsgrupper per nivå
- tusentals slumpade fyrval utan krockar i `grp`, bild eller ord
- inga bildfrågor på ord utan bild, och Bygg ordet bara med godkända ord
- stjärnor, kronor, mål, svit, viktning, och spara och hämta
- alla klipp finns och är inte tomma
- `APP_VERSION` = `CACHE`

Dessutom provkörs appen i Chrome i mobilstorlek, ljust och mörkt, med och utan nät.
