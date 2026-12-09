# 25 · Tesla wrap- & stickermaker

Een webpagina waarop je een eigen **wrap** voor je Model Y ontwerpt op Tesla's officiële sjabloon, en van je tekst of logo een **snijbestand voor een vinylsticker** maakt voor de **xTool C1**. Alles draait in je eigen browser: je plaatjes worden niet geüpload en er zijn geen accounts, API-sleutels of kosten.

Live: https://tech-demos-henna.vercel.app/25-tesla-wrap/

## Gebruiken

1. Open de live link. Standaard staat het sjabloon **Model Y** klaar (dat is het sjabloon voor een Model Y uit 2022; de nieuwere 2025+-uitvoeringen en de Model Y L staan in het keuzemenu).
2. Kies een **voorbeeld** of stel zelf een **patroon** in: effen, verloop, strepen, ruiten, stippen, carbon of camouflage, met eigen kleuren, grootte en hoek.
3. Geef één paneel een eigen kleur met **Paneel kleuren** en klik op het paneel.
4. Voeg **tekst** toe (acht lettertypen, kleur, rand) en/of een **plaatje of logo** (PNG, JPG, WEBP, SVG, iPhone-HEIC; kiezen, slepen of plakken). Sleep een laag naar de plek die je wilt, scroll over het sjabloon om hem groter of kleiner te maken, of gebruik de schuiven. Alles wordt afgeknipt op de vorm van de auto-onderdelen, net als bij Tesla's eigen voorbeelden.
5. Kijk naar het **voorbeeld op de auto** (globaal, zie *Beperkingen*) en klik op **PNG downloaden**.

Tekst staat rechtop op de zijkant van de auto als je hem op de ene zijstrook van het sjabloon 90° draait en op de andere −90° (zo doet Tesla het ook in hun voorbeeld). De knoppen **↻ 90°**, **↺ −90°** en **Kopie op andere kant** doen dat voor je.

## De wrap op de auto krijgen

De eisen komen uit Tesla's eigen uitleg (zie *Bronnen*). De demo houdt je bestand daaraan:

- PNG, **512×512 tot 1024×1024 pixels** (de demo exporteert 1024×1024, de maat van het sjabloon), maximaal **1 MB**. Past het bestand niet, dan verlaagt de demo automatisch het aantal kleuren en zo nodig het formaat. Je ziet de grootte en afmetingen onder de knop.
- Bestandsnaam: letters, cijfers, spaties, `_` en `-`, maximaal 30 tekens. De demo zuivert je naam daarop.
- **USB-stick:** formatteer als exFAT, FAT32 (Windows), MS-DOS FAT (Mac), ext3 of ext4 (niet NTFS). Maak in de hoofdmap een map `Wraps` en zet de PNG daarin. Zet er geen kaart- of software-updatebestanden op.
- **Tesla-app** (versie 4.59.0 of nieuwer, volgens Tesla): *Creations → Wrap → Upload*, als jouw app en software dat al tonen. Ik heb dit zelf niet op een auto uitgeprobeerd.
- In de auto: *Toybox → Paint Shop → tabblad Wraps*. Tesla laat tot 10 wraps vanuit de app en tot 10 vanaf USB toe.

## De sticker snijden op de xTool C1

1. Vink bij de tekst(en) en plaatjes die in de sticker moeten **sticker** aan (nieuwe lagen staan standaard aan).
2. Stel de **breedte** in (50 tot 600 mm). De hoogte volgt vanzelf. De demo meldt als de sticker groter is dan de standaardmat van de C1 (ongeveer 304,8 × 304,8 mm).
3. Tekst wordt omgezet naar lijnen (opentype.js). Een plaatje wordt eenkleurig gemaakt en gevolgd (imagetracer.js): heeft het een doorzichtige achtergrond, dan telt alles wat zichtbaar is; anders bepaalt de **drempel** wat vorm is, met **omkeren** voor een wit logo op donker. Wat elkaar raakt of overlapt wordt samengevoegd (Clipper), zodat er geen dubbele snijlijnen door letters lopen.
4. Download de **SVG**: echte millimeters (`width="150mm"`), één kleur, alleen gesloten paden, geen vulling, lijndikte 0,1 mm. Kies je *Gevuld*, dan krijg je een zwarte vorm in plaats van snijlijnen.
5. Open de SVG in xTool Studio en stel de lijnen daar in op snijden.
6. De demo **waarschuwt** als delen dunner zijn dan ongeveer 0,5 mm of spleten smaller zijn dan dat. Vinyl met zulke details laat bij het afpellen los of scheurt. Maak de sticker dan groter of kies een dikker lettertype. Snij eerst een proefstukje.

Normaal staat de sticker recht, ook als je de tekst op het sjabloon hebt gedraaid. Vink *Draaiing van de lagen meenemen* aan als je de tekst gedraaid wilt houden.

## Privacy

Alles gebeurt in je browser. Je foto's en logo's blijven op je apparaat. Alleen de bibliotheken, lettertypen, Tesla's sjabloon en de voorbeeldafbeelding van de auto worden bij het openen van de pagina opgehaald (jsDelivr en, als reserve, GitHub).

## Beperkingen

- **Geen 3D-voorbeeld.** Er is geen vrij te gebruiken 3D-model van de Model Y dat dezelfde indeling heeft als het sjabloon, dus het voorbeeld op de auto is een Tesla-afbeelding die de **gemiddelde kleur** van je ontwerp krijgt. Patronen, tekst en plaatjes zie je daar niet. Het echte resultaat zie je in de Paint Shop van de auto; probeer eerst iets eenvoudigs.
- Welk paneel waar op de auto zit staat niet in Tesla's sjabloon uitgelegd; de demo noemt de panelen daarom niet. Test met een duidelijke tekst of kleur per paneel om het te zien.
- Niet geprobeerd op een echte auto en niet met een echte C1 gesneden.
- Het sjabloon voor een 2022 Model Y is een aanname: Tesla noemt de oorspronkelijke map gewoon "Model Y", en die is hier de standaard.
- Sticker: een foto levert veel kleine stukjes op; gebruik een logo of tekening met duidelijk contrast. Details dunner dan 0,5 mm kun je niet goed snijden. Plaatjes worden voor het volgen verkleind tot 500 pixels.
- Schrijflettertypen (Pacifico, Lobster) hebben dunne verbindingen; de waarschuwing laat zien als dat misgaat.
- Sjabloon en afbeelding komen live van jsDelivr (of GitHub). Zonder internet kun je zelf `template.png` van Tesla kiezen, maar de bibliotheken en lettertypen hebben ook internet nodig.
- Merklogo's zijn er bewust niet ingebouwd; je levert je eigen plaatje aan. Let op merk- en auteursrechten van wat je erin zet. Deze demo is niet van of goedgekeurd door Tesla.

## Bronnen en licenties

- **Sjablonen en voorbeeldafbeelding:** [teslamotors/custom-wraps](https://github.com/teslamotors/custom-wraps), vaste versie `86c7d31` (22 juli 2026), mappen `modely`, `modely-2025-base`, `modely-2025-premium`, `modely-2025-performance` en `modely-l`. Die repo heeft **geen licentiebestand** (GitHub toont geen licentie). Tesla publiceert de sjablonen om er wraps mee te maken. Daarom kopiëren we ze **niet** in deze repo, maar laden we ze live; zie `NOTICE-tesla-custom-wraps.txt`.
- Bibliotheken van jsDelivr: [opentype.js](https://opentype.js.org/) 1.3.4 (MIT), [imagetracer.js](https://github.com/jankovicsandras/imagetracerjs) 1.2.6 (Unlicense), [clipper-lib](https://sourceforge.net/projects/jsclipper/) 6.4.2 (Boost), [upng-js](https://github.com/photopea/UPNG.js) 2.1.0 (MIT), [heic2any](https://github.com/alexcorvi/heic2any) 0.0.4 (MIT).
- Lettertypen via [Fontsource](https://fontsource.org/): Bebas Neue, Oswald, Anton, Roboto, Orbitron, Permanent Marker, Lobster, Pacifico, allemaal SIL Open Font License 1.1.
