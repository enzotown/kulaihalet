# Kula i hålet

En klassisk kul-lek för barn 4–7 år. Barnet drar kulan mot hålet och släpper:
**svepets längd blir kulans rull-längd** och svepets riktning blir rullriktningen.
Kulan stannar där den stannar, barnet skjuter igen — inget kan förloras — och
rösten räknar kulorna som ligger i hålet.

Live: https://kulaihalet.shipholm.dev

## Vad som finns i mappen

| Fil | Vad den är |
| --- | --- |
| `index.html` | hela skalet (canvas, manifest, service worker, röstscripten) |
| `app.js` | spelet: layout, fysik, ritning, inmatning, testkrok `window.__kh` |
| `kotten.js` | figuren Kotten (KOTTEN.draw / KOTTEN.drawAtFeet), kopierad från `verktyg/kotten/` |
| `sma-ljud.js` | tyst pet när ett tryck inte låter något annat |
| `ljud/roster.txt` | meningarna appen säger (17 rader) |
| `ljud/kulaihalet-NN.mp3` | röstfilerna från Shipholms `speak` (röst `omni`, fart 0.9) |
| `ljud/lines.js` | `window.__ROST = { mening: id }` |
| `ljud/rosten.js` | uppspelningen (pool, upplåsning vid första tryck, abort-omförsök) |
| `larare.html` | lärarsida: målgrupp, vad som tränas, Lgr22, lekens ursprung |
| `sw.js` | offline-cache efter första besöket |
| `manifest.webmanifest` | "Lägg till på hemskärmen" |

## Mekaniken

**Stoppsträckan är exakt sveplängden.** Friktionen är exponentiell (`v *= exp(-KD·dt)`
med `KD = 4`), så kulan rullar `fart / KD` pixlar. Farten sätts ur svepet som
`fart = sveplängd · KD`, alltså rullar kulan precis så långt fingret drogs — den prickade
förhandsvisningen ljuger aldrig. Barnet behöver inte kunna läsa: "dra lika långt som
avståndet" syns i bilden.

- **Riktning** = svepets riktning (man drar *mot* hålet, inte som en slingshot bakåt).
- **Hålet fångar** kulan när den är inom mynningen och långsammare än 900 px/s.
  Fortare än så rullar kulan över hålet — det är därför för hårda svep inte lönar sig.
- **Nära nog räknas:** stannar kulan inom 1,7 hålradier rullar den i ändå. Toleransen blir
  ungefär −11 % till +32 % av avståndet.
- **Stenarna i vägen** studsar kulan (0,55 av farten kvar) och ligger kvar på samma plats
  i förhållande till planen vid vridning.
- **Rundorna:** 3 kulor på 0,32 av planen, 4 på 0,46, 4 på 0,58 med en sten, 5 på 0,70 med
  två stenar. Fyra stjärnor ger fest: 6 kulor, hålet töms och leken börjar om hur länge som helst.

## Testkroken

```js
window.__kh.state()        // läge, kula, hål, stenar, antal i hålet, __errs
window.__kh.rects()        // layouten i pixlar
window.__kh.svep(len, grad) // skjut mot hålet: len = sveplängd (null = exakt fram)
window.__kh.auto()          // spela en hel runda med perfekta svep
window.__kh.tick(20)        // spola fysiken 20 bildrutor
window.__kh.runda(i)        // hoppa till runda i (0–3)
window.__kh.fest()
```

`__kh.tick` kör bara `update()`, inte `draw()`, så en skärmbild behövs efter en `tick`
innan layouten läses — annars kan `rects()` svara med gammal geometri.

## Källor

Leken är den klassiska kulan (kulspel / spelkula, "rolly hole" på engelska): barnet
rullar eller knäpper sin kula mot ett hål i backen. Källor: svenska Wikipedia
*Kulspel* och *Spelkula*; Britannica *Marble*; The Strong (National Museum of Play),
*Playing for "Keepsies"* (rolly hole/rabbit hole — "shoot the marbles into target holes
in the ground"); encyclopedia.com (kulor i Tutankhamuns grav, glaskulan från Tyskland
1846); The Forgotten Toy Shop (Egypten ~4000 f.Kr., Romerska muralmålningar i Bath).

## Bra att veta

Innehållet är AI-skrivet när spelet byggdes och ligger färdigt i appen. Inget skickas till
någon AI när barnet spelar, inget barns data lämnar enheten, och barnet kan inte få ett
oväntat svar. Inga konton, ingen reklam, ingen tidspress, inga förlusttillstånd.
