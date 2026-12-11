# 26 · Naampuzzel-maker

Typ een naam en krijg een **plank met een vakje per letter** en **losse letters** die er met een beetje speling in passen. Je downloadt een **kleuren-3MF voor de Snapmaker U1** (de plank en elke letter als apart onderdeel met een naam), **STL's** en een **SVG op ware grootte (mm)** om de puzzel uit hout of acryl te snijden op de **xTool C1 of O1**. Alles draait in je eigen browser: er wordt niets geüpload en er zijn geen accounts, API-sleutels of kosten.

Live: https://tech-demos-henna.vercel.app/26-naampuzzel/

![screenshot](screenshot.png)

## Gebruiken

1. Open de live link en typ een **naam** (1 tot 12 tekens). A–Z, cijfers, spatie, streepje en Nederlandse letters zoals é, ë, ï, ö en ü werken.
2. Kies een **lettertype**: Lilita One, Titan One, Paytone One of Sniglet. Allemaal dik en rond, met een open licentie (SIL OFL).
3. Stel de **maten** in:
   - **Letterhoogte**: de hoogte van een hoofdletter (standaard 40 mm). Wordt de plank breder dan de **maximale breedte** (standaard 240 mm, past op het bed van de U1), dan worden de letters vanzelf kleiner en zie je dat in een melding.
   - **Dikte van de letters** (standaard 6 mm): zo diep zijn ook de vakjes, dus een letter ligt precies gelijk met de rand.
   - **Dikte van de bodem** (standaard 2 mm), **rand rond de vakjes** (5 mm) en **wand tussen twee vakjes** (2 mm).
   - **Speling** rond elke letter (standaard 0,3 mm).
   - **Vingergat**: een rond gat door de bodem onder elke letter, zodat je de letter er met je vinger uit kunt duwen. De demo zet het gat op de plek waar de letter het dikst is en maakt het niet groter dan de letter toelaat.
4. Kijk naar het **voorbeeld in 3D**: elke letter heeft een eigen kleur. *Samengebouwd*, *Uit elkaar* en *Zoals geprint* (de letters in een rij onder de plank).
5. Onder **Onderdelen en controle** zie je dat elk onderdeel **dicht** is (watertight, positief volume). Meldingen (te kleine letters, te dun wandje, past niet op het bed) staan er ook.
6. Download:
   - **3MF voor de U1**: plank = kop 1, elke letter een eigen onderdeel met naam ("Letter 2 O") op kop 2, 3 en 4 om en om, midden op het bed van 270 × 270 mm. Gesloten, zonder support.
   - **STL (alles)**: plank en letters in één bestand, zoals ze op de plaat liggen.
   - **STL's per onderdeel (zip)**: plank en elke letter apart.
   - **SVG voor de xTool**: op ware grootte in mm (zie hieronder).

## Letters met een gat (A, B, D, O, P, Q, R)

Kies bij **Letters met een gat erin**:

- **Eilandje blijft in het vakje staan** (standaard): het binnenvlakje van bijvoorbeeld de O blijft als eilandje op de bodem staan. De letter krijgt een echt gat en past er met dezelfde speling omheen. Zo past de puzzel precies en voelt hij als een echte puzzel.
- **Vakje zonder eilandje**: het vakje is gewoon de buitenvorm; de letter heeft nog steeds zijn gat, maar op de bodem eronder is geen eilandje. Handig bij kleine gaten of als je de bodem effen wilt.

Een letter met losse stukjes (i, j, é, ë, ï) is één onderdeel met meer stukjes; elk stukje krijgt een eigen vingergat als er genoeg ruimte is. Is een punt of accent te klein voor een vingergat, dan meldt de demo dat; duw hem er dan met een naald uit.

## Printen op de Snapmaker U1

- Open de 3MF in Snapmaker Orca. De plank en de letters staan als losse onderdelen met een naam in de lijst. Kleuren kies je per onderdeel; de U1 heeft 4 koppen, dus de letters wisselen om en om tussen kop 2, 3 en 4. Wil je alle letters in één kleur, zet ze dan op dezelfde kop.
- Laagdikte 0,2 mm, 3 wanden en 15% vulling is ruim genoeg. Alle onderdelen liggen plat op de plaat: **geen support nodig**.
- **Speling testen:** print eerst een korte naam (bijvoorbeeld "IO") met je eigen filament. Zit een letter te strak, zet de speling dan op 0,4 mm. Is hij te los, dan op 0,2 mm. PLA is meestal goed met 0,3 mm; PETG heeft vaak iets meer nodig.
- Zit de onderrand van de letters strak ("elephant foot", de eerste laag perst iets uit)? Zet in Orca "Elephant foot compensation" op 0,1–0,2 mm of schuur de onderrand even.
- Een wandje dunner dan 0,8 mm (twee printlijntjes) kan loslaten. De demo waarschuwt als een accent of puntje zo dicht tegen een letter zit.
- Afwerken: verf de letters met Posca of acryl voordat je ze in de plank legt, dan komt er geen verf in de vakjes.

## Snijden op de xTool C1 of O1

De SVG heeft de juiste afmetingen in millimeters (`width="…mm"`) en drie delen: **bovenlaag** (buitenrand en vakjes), **onderlaag** (buitenrand en de vingergaten) en **losse letters**. Rode lijnen (0,1 mm, geen vulling) zijn snijlijnen; de blauwe cijfers zijn labels om de vakjes en letters bij elkaar te zoeken.

1. Open de SVG in xTool Studio en zet de rode lijnen op **snijden**. Zet de blauwe labels op niet uitvoeren of graveer ze, zoals je wilt.
2. Snijd de **bovenlaag** en de **letters** uit hetzelfde materiaal, zoals multiplex of acryl van ongeveer de dikte van de letters (instelling "Dikte van de letters", standaard 6 mm). Voor dun materiaal, bijvoorbeeld 3 mm, zet je de letterdikte op 3 mm of snijd je alles twee keer.
3. Snijd de **onderlaag** (met de vingergaten) uit dun materiaal en lijm de bovenlaag erop.
4. **Eilandjes** in A, B, O enzovoort vallen bij lasersnijden los uit de bovenlaag. Lijm ze met houtlijm op hun plek op de onderlaag. Kies je *Vakje zonder eilandje*, dan heb je dit gedoe niet.
5. **Speling bij laser:** de straal verwijdert zelf al een smalle streep (ongeveer 0,1–0,2 mm). Zet de speling daarom op 0,05–0,15 mm voordat je de SVG downloadt, anders zitten de letters te los. Snijd eerst een proefstukje.

## Hoe het werkt (kort)

- **Letters:** opentype.js zet elke letter om in contouren. Counters (gaten) blijven gaten.
- **Vakjes en plank:** Manifold (CrossSection) maakt van elke letter een vakje door de vorm met de speling te vergroten. De letters worden zo dicht naast elkaar gezet dat er overal minstens de ingestelde wand tussen de vakjes zit (letters als A en V mogen een beetje in elkaar haken). De plank is een afgeronde rechthoek rond alle vakjes.
- **Vingergat:** het punt in de letter dat het verst van alle randen ligt, met een gat zo groot als past, hoogstens de ingestelde doorsnede.
- **Controle:** elk onderdeel wordt gecontroleerd zoals een slicer dat doet: elke rand precies twee driehoeken, positief volume.

## Getest

Bij het bouwen zijn namen gemaakt met o.a. NOVA, BOOS, ABDOPR, Daphné, MARIE-CLAIRE, een naam in kleine letters met ï en ë, en een naam met cijfers, in alle vier de lettertypen en met en zonder eilandje. Met trimesh en shapely is voor elk onderdeel gecontroleerd dat het watertight is met positief volume, dat elke letter in zijn vakje past met minstens de ingestelde speling rondom, dat de wand tussen vakjes de ingestelde dikte heeft en dat de vingergaten in de letter en door de bodem vallen. De 3MF is geopend en heeft de plank en elke letter als apart benoemd onderdeel; de SVG heeft eenheden in mm. Nog niet geprint of gesneden op een echte U1, C1 of O1.

## Bronnen en licenties

- Idee en opzet: [name-puzzle](https://github.com/okkays/name-puzzle) van Kevin Kays, MIT-licentie. De licentie en een uitleg staan in `NOTICE-name-puzzle.txt`. De code van deze demo is nieuw geschreven.
- NameJig (danfoygel/namejig) heeft geen licentie en is niet gebruikt.
- Lettertypen in `fonts/`, SIL Open Font License 1.1: Lilita One, Titan One, Paytone One en Sniglet (licentieteksten ernaast).
- Via jsDelivr geladen: Manifold (Apache-2.0), opentype.js (MIT), three.js (MIT).
