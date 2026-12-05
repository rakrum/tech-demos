# 19 · Koekjesvormenmaker

Een webpagina waarop je je eigen **koekjesuitsteker** maakt, met een passende **stempel** erbij. Je kiest een kerstvorm (ster, kerstboom, hart, peperkoekmannetje of kerstbal) of maakt een **Eigen vorm** van een logo, tekening of foto (SVG, PNG, JPG, WEBP of iPhone-HEIC). Je stelt de maat in millimeters in en downloadt een printklaar bestand voor de **Snapmaker U1**.

De stempel drukt de binnentekening in het deeg, bijvoorbeeld de ogen en knoopjes van het peperkoekmannetje of de lijnen van je eigen tekening.

Alles draait in je eigen browser. Je plaatje wordt niet geüpload en er zijn geen accounts, API-sleutels of kosten.

## Gebruiken

1. Open de live link: https://tech-demos-henna.vercel.app/19-koekjesvormen/
2. Kies een vorm, of klik op **Eigen vorm** (of sleep of plak een bestand op de pagina). **Voorbeeldtekening** laat zien hoe het werkt met een sneeuwpop. Zie het kopje *Eigen vorm* hieronder.
3. Stel de **grootte** in (40 tot 200 mm, langste zijde van het koekje; de demo meldt als het niet op het bed van de U1 past) en eventueel de wanddikte, hoogte en rand.
4. Bekijk het resultaat in 3D: links de uitsteker, rechts de stempel.
5. Download:
   - **3MF**: uitsteker en stempel als twee losse objecten in één bestand.
   - **STL uitsteker** of **STL stempel**: elk apart.

Onder het 3D-beeld staat de echte maat in mm. Als er "✔ printklaar" staat, is elk onderdeel één dicht, waterdicht geheel.

## Eigen vorm (logo, tekening of foto)

Je logo blijft op je eigen apparaat; er wordt niets geüpload. Alles gebeurt in je browser. Gebruik het voor persoonlijk gebruik en let op de merk- en auteursrechten van wat je erin zet. Er zit bewust geen enkel merklogo in deze demo; je levert het plaatje zelf aan.

- **Invoer:** SVG, PNG, JPG, WEBP en HEIC (iPhone-foto; wordt in je browser omgezet met heic2any van jsDelivr, in Safari gaat het zelf). Via **Eigen vorm** (bestand kiezen), door te **slepen**, of door te **plakken** (Ctrl/⌘+V, ook SVG-code als tekst). Het bestandstype wordt aan de inhoud herkend, dus een bestand zonder (of met een verkeerde) bestandsnaam-extensie of MIME-type werkt ook.
- **SVG:** de browser tekent alles, dus **vulling én lijn** tellen allebei als vorm, ook zonder achtergrond en zonder vaste maat. Een logo van één kleur op een doorzichtige achtergrond (zwart of wit) werkt het best.
- **PNG, JPG, WEBP, HEIC:** met **Drempel** en **Omkeren** maak je er zwart-wit van; de contouren worden gevolgd en gladgestreken. Is er een doorzichtige achtergrond, dan telt alles wat niet doorzichtig is als vorm.
- **Losse delen:** **Alle delen samen** (standaard) maakt van alles wat elkaar raakt of overlapt één uitsteker, bijvoorbeeld twee overlappende letters. Echt losse delen krijgen elk hun eigen rand. Met **Delen samenvoegen / gaatjes dichten** (tot 10 mm) smelten delen die dichtbij elkaar liggen tot één vorm. **Alleen de grootste vorm** laat de rest weg.
- **Twee manieren:**
  - **Uitsteker + stempel met binnentekening**: een uitsteker met de buitenomtrek, plus een aparte stempel die de tekening (bijvoorbeeld de letters) in het deeg drukt. Gaten, zoals in een O of een ring, blijven open op de stempel. Optioneel alleen als **contourlijnen** in plaats van massief.
  - **Alleen de buitenomtrek**: de klassieke uitsteker. Gaten worden genegeerd, dus een ring wordt een schijf.
- **Maat:** langste zijde 40 tot 200 mm, met dezelfde wanddikte, hoogte en flens als de andere vormen. De demo controleert of elk onderdeel op het bed past (270 × 270 mm min 5 mm rand rondom) en schakelt de downloads uit als dat niet zo is. Passen uitsteker en stempel niet naast elkaar in de 3MF, dan komt de stempel eronder, of op een aparte plaat.

## Printen op de Snapmaker U1

- **PLA of PETG**, laagdikte **0,2 mm**, 3 wanden, 15 tot 20 % vulling.
- Print alles **zoals het ligt**: de uitsteker met de brede rand op het bed (de dunne snijrand wijst omhoog), de stempel met de tekening naar boven. Je hebt geen support nodig.
- Laat de standaardinstellingen voor de **dunne snijrand** (0,8 mm) aan. Dat zijn precies twee lijnen van een 0,4 mm-nozzle, en hij snijdt veel scherper.
- Alles is **gespiegeld**, zodat het koekje en de afdruk er net zo uitzien als je tekening. Je drukt ze tenslotte omgekeerd in het deeg. Bij de voorbeeldvormen zie je daar niets van.
- De stempel is rondom 1 mm kleiner dan het koekje (instelbaar), dus je kunt hem in de uitsteker drukken terwijl het koekje er nog in zit.

## Voedselveiligheid

Geen enkel filament is officieel voedselveilig. In de laagjes van een 3D-print blijven kleine resten achter, waar bacteriën in kunnen groeien. Voor **kort contact met koekjesdeeg** is het prima:

- Was met de hand in **lauw water** met een beetje afwasmiddel, niet in de vaatwasser (PLA vervormt bij warmte).
- Of leg **bakpapier of huishoudfolie** tussen de vorm en het deeg.
- Gebruik bij voorkeur een eigen rol filament zonder kleurstofjes of glitters voor dingen die met eten in aanraking komen.

## Beperkingen

- Niet getest op een echte U1; bekijk het model altijd even in de slicer voordat je print.
- Een eigen vorm is een **uitsteker van de buitenomtrek**: details binnenin zitten op de stempel, niet in de uitsteker. Bij **Alle delen samen** krijgen echt losse delen elk een eigen rand (losse delen in een gat van een ander deel horen er gewoon bij). Met **Alleen de grootste vorm** vervalt de rest.
- **Dunne details:** een uitsteker kan geen details fijner dan ongeveer 0,5 mm maken. Dunne sierlijntjes en krulletjes (bijvoorbeeld de dunne schreefjes van een letter) verdwijnen of vervagen dus bij een klein koekje; maak de vorm groter of gebruik een dikker plaatje. Op de stempel verdwijnen lijntjes dunner dan ongeveer 0,6 mm. Met **Lijnen op de stempel dikker maken** kun je ze steviger maken.
- Een stempel van een logo in één kleur is een massieve kopie van de vorm (er is geen binnentekening om uit te kiezen); kies dan eventueel **contourlijnen**.
- Een foto of plaatje wordt intern verkleind tot ongeveer 800 pixels. Voor een koekje is dat ruim genoeg, maar heel fijne details gaan daarbij verloren.
- Van een HEIC-foto met een complexe achtergrond komt zelden een mooie vorm; knip eerst uit (demo 04).
- Alleen getest met zelfgemaakte testplaatjes; niet op een echte U1 geprint.
- Er zit geen handvat op de stempel. De plaat is 4 mm dik, zodat je hem goed kunt vastpakken.

## Bestanden

`index.html`, `app.js` (pagina, plaatje inlezen: SVG, PNG, JPG, WEBP, HEIC, slepen en plakken, 3D-beeld), `cutter.js` (de vormen, het volgen van de contouren, uitsteker en stempel met Manifold, STL/3MF-export en controle), `LICENSE-cookie-cutter-designer.txt`, `screenshot.png`.

## Bronnen

- Geïnspireerd op [Cookie Cutter Designer](https://github.com/razorglyon/cookie-cutter-designer) van razorglyon (MIT-licentie, zie `LICENSE-cookie-cutter-designer.txt`): het idee van uitsteker met losse stempel, wand en flens in millimeters, en een controle op dichte modellen. De code hier is opnieuw en veel kleiner geschreven.
- [Manifold](https://github.com/elalish/manifold) (Apache-2.0) voor de 3D-vormen, [three.js](https://threejs.org) (MIT) voor het 3D-beeld en [heic2any](https://github.com/alexcorvi/heic2any) (MIT) voor iPhone-HEIC (alleen geladen als je een HEIC kiest), alles via jsDelivr.
