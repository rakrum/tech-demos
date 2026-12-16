# 27 · Twee-beelden-print

Maak van **twee foto's één 3D-print**. De print heeft rijen smalle ribbels. Elke ribbel heeft een linkervlak en een rechtervlak: de linkervlakken samen vormen foto A, de rechtervlakken foto B. **Kijk je van links, dan zie je foto A; kijk je van rechts, dan zie je foto B.** Het witte deel (plaat en ribbels) en de zwarte beeldvlakjes zijn twee aparte onderdelen, zodat de **Snapmaker U1** ze met twee printkoppen in twee kleuren print. Alles draait in je eigen browser: er wordt niets geüpload en er zijn geen accounts, API-sleutels of kosten.

Live: https://tech-demos-henna.vercel.app/27-twee-beelden-print/

![screenshot](screenshot.png)

## Gebruiken

1. Open de live link. Er staan meteen twee voorbeeldplaatjes klaar (zon met bergen, en een hart), zodat je direct ziet hoe het werkt.
2. Kies bij **Van links zie je** en **Van rechts zie je** elk een foto: JPG, PNG, WebP of **HEIC** van de iPhone (ook bestanden zonder extensie werken). Je kunt een foto ook op het vakje slepen.
3. **Uitsnede**: sleep in het zwart-witplaatje om de foto te verschuiven, gebruik de zoomschuif (of scroll), en vink eventueel **Spiegelen** of **Omkeren (negatief)** aan. Het zwart-witplaatje laat precies zien welke vakjes zwart worden.
4. **Zwart-wit**: kies **Dithering** (stipjes, geeft grijstinten; goed voor foto's) of **Drempel** (strak zwart-wit; goed voor silhouetten, logo's en tekst). Stel **Drempel** en **Contrast** bij tot beide plaatjes er goed uitzien.
5. **Maat en ribbels**: breedte 60–240 mm (standaard 120 mm), verhouding (vierkant, staand, liggend), **ribbelafstand** (3–8 mm; kleiner = meer detail), hoek van de vlakken (standaard 60°) en plaatdikte. De print wordt nooit hoger dan 240 mm; anders wordt de breedte vanzelf kleiner en zie je een melding.
6. Bekijk het **3D-voorbeeld**: klik op **Van links**, **Recht ervoor** en **Van rechts**, gebruik de kantelschuif, sleep om te draaien, of zet **Heen en weer** aan.
7. Download:
   - **3MF voor de U1 (2 kleuren)**: één object met twee onderdelen, "Wit - basis en ribbels" op kop 1 en "Zwart - beeldvlakjes" op kop 2 (kies zelf andere koppen bij *Wit/Zwart op printkop*), midden op het bed van 270 × 270 mm.
   - **STL wit** en **STL zwart** los, of **beide STL's in een zip**.

Beide onderdelen worden in de browser gecontroleerd op **dicht (manifold)**; dat zie je onder het 3D-voorbeeld.

## Printtips

- **Kleur per kop**: wit filament in kop 1, zwart in kop 2 (of wat je bij *Wit/Zwart op printkop* kiest). De 3MF zet de koppen al goed; je hoeft in Snapmaker Orca alleen de filamentkleuren te controleren.
- Print **plat met de ribbels omhoog**, zonder support. Laagdikte 0,2 mm werkt; 0,12 mm geeft scherpere ribbeltoppen. Mondstuk 0,4 mm.
- Standaard (120 mm, ribbelafstand 3,4 mm) is de print ongeveer 4,3 mm hoog en elk beeldvakje ongeveer 1,2 × 1,7 mm. Onder 3 mm ribbelafstand worden de vakjes te smal voor een 0,4 mm-mondstuk; daarom kan dat niet.
- **Beste kijkhoek**: hang of zet de print rechtop met de ribbels verticaal en kijk vanaf ongeveer **30° tot 55° van links of rechts** (bij vlakken van 60°). Recht ervoor zie je beide beelden door elkaar. Een steilere hoek (65–70°) maakt het wisselen scherper maar de ribbels hoger.
- Simpele beelden met veel contrast werken het best: silhouetten, grote vormen, tekst, een portret met een lichte achtergrond. De ribbels geven maar ongeveer 30–50 vakjes in de breedte.
- Tussen de vlakken zit steeds een smal wit randje (0,5 mm, op de top en in het dal). Daardoor raken zwarte vakjes van verschillende vlakken elkaar nooit en blijven beide onderdelen netjes dicht.

## Hoe het werkt

De print is een witte plaat met ribbels die een trapezium-profiel hebben: dal (0,5 mm) · schuin linkervlak · smalle top (0,5 mm) · schuin rechtervlak. Elk schuin vlak is langs de ribbel opgedeeld in vakjes. Elk vakje krijgt de grijswaarde van het stukje foto op die plek; na drempel of dithering wordt een donker vakje een zwart blokje dat tot aan het schuine vlak reikt. Van links kijk je tegen alle linkervlakken aan (foto A) en zie je de rechtervlakken bijna niet; van rechts andersom. Dat principe heet ook wel *tabula scalata* of *agamograaf*.

## Bestanden

- index.html – pagina en bediening
- app.js – foto's inlezen (ook HEIC), uitsnede, zwart-wit, 3D-voorbeeld (three.js) en downloads
- geometry.js – ribbels, vakjes, dichte meshes, controle, STL en 3MF
- screenshot.png – voorbeeld

Het idee is geïnspireerd op [pistograph.com](https://pistograph.com) (Show HN, december 2026). De code van deze demo is onafhankelijk en zelf geschreven; er is niets van pistograph gebruikt. 3D-weergave met [three.js](https://threejs.org) (MIT), HEIC-omzetting met [heic2any](https://github.com/alexcorvi/heic2any) (MIT), beide via een CDN geladen.
