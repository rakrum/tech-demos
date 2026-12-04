# 21 · Zeg het, print het (vorm uit gewone woorden)

Typ in gewoon Nederlands wat je wilt maken, bijvoorbeeld *hoge gegroefde vaas van 20 cm*, *kaarsenhouder met 8 kanten* of *plantenpot met afvoer en voetje*. De demo leest je woorden, kiest het ding en zijn kenmerken en maakt er meteen een 3D-vorm van. Daarna stel je alles bij met schuifjes. Een **printcontrole** zegt in gewone woorden of het goed te printen is.

Je krijgt een **3MF of STL voor de Snapmaker U1** en een **SVG op ware grootte** voor de xTool: een bijpassende onderzetter, of de vorm zelf bij een onderzetter, label of hanger.

Er zit geen AI of taalmodel in. Een eenvoudige woordenlijst doet het werk, dus het is gratis en alles gebeurt in je eigen browser. Er wordt niets geüpload.

![screenshot](screenshot.png)

## Gebruiken

1. Open de live link: https://tech-demos-henna.vercel.app/21-zeg-het-print-het/
2. Typ wat je wilt maken en druk op **Maak het**, of klik op een voorbeeld, zoals 🎄 *Kerst-waxinelichthouder*, ⭐ *Ster-vaasje*, 🎁 *Cadeaubakje met deksel*, 🎄 *Kerstboom-vaasje*, ❤ *Hartjesdoosje* of ❄ *Kersthanger*.
3. Onder **Zo las ik het** zie je hoe je woorden gelezen zijn: het ding (blauw), de kenmerken en de maten. Woorden die hij niet begrijpt, niet kan gebruiken of nog niet kan, staan eronder. Hij negeert ze niet stilletjes. Een kleine tikfout (*vaaas*) verbetert hij zelf en hij laat zien dat hij dat gedaan heeft.
4. Stel bij **2. Bijstellen** alles bij: het ding, de doorsnede of vorm, de maten in mm, de wanddikte, de draaiing, een schuine rand, de afvoer, het oor, het deksel en de rest.
5. Kijk bij **5. Printcontrole**: ✔ is goed, ⚠ is een aandachtspunt, ✖ moet je eerst oplossen en 💡 is een tip.
6. Download de **3MF voor de U1**, een **STL** of de **SVG voor de xTool**.

## Voorbeelden die hij begrijpt

| Je typt | Hij maakt |
|---|---|
| hoge gegroefde vaas van 20 cm | een vaas van 200 mm hoog met 12 groeven |
| kaarsenhouder met 8 kanten | een achtkantige waxinelichthouder met een gat van Ø 40 mm |
| plantenpot met afvoer en voetje | een pot met 4 afvoergaten en een holle voetring |
| kerst waxinelichthouder ster met 6 punten 30 graden gedraaid | een gedraaide zespuntige ster met een waxinelichtgat |
| sterrenvaasje 12 cm | een stervormig vaasje van 120 mm |
| kerstboom vaasje 18 cm | een gedraaid, taps toelopend stervaasje (een kerstboompje) |
| cadeaubakje met deksel 8 x 8 x 5 cm | een bakje van 80 × 80 × 50 mm met een los deksel |
| cadeaudoosje in hartvorm met deksel | een hartvormig doosje met deksel |
| bakje 12 x 8 x 4 cm met 3 vakken | een bakje met twee tussenschotten |
| mok met oor 9 cm hoog | een mok met een oor |
| schaaltje in bloemvorm | een schaaltje met 6 bloembladen |
| gedraaide vaas met 6 kanten, 25cm hoog | een gedraaide zeskantvaas |
| scheve vaas / vaas met schuine rand | een leunende vaas / een vaas met een schuin afgesneden rand |
| zeshoekige onderzetter 10 cm | een zeskant als SVG (en 3D-plaatje) |
| kersthanger ster met gat 7 cm | een sterhanger met ophanggat |

**Dingen:** vaas, knopvaas, fles, beker, mok, kopje, kom, schaal, schaaltje, plantenpot, potje, pennenbak, waxinelichthouder, kandelaar, bakje, doosje, dienblad, onderzetter, label, hanger en boekenlegger. Verkleinwoorden en samenstellingen werken ook: *vaasje*, *cactuspotje*, *sterrenvaasje*.

**Kenmerken:** rond, vierkant, rechthoekig, zeshoekig of *8 kanten*, ster of *6 punten*, gegroefd of *12 groeven*, bloemvorm, hartvorm, kerstboom, gedraaid of *30 graden gedraaid*, schuine rand, scheef, bol, met hals, taps, recht, met afvoer, met voetje, met oor, met deksel, met vakken, met gat, en een dikke of dunne wand.

**Maten:** *20 cm*, *15 cm hoog*, *10 cm breed*, *doorsnede 8 cm*, *12 x 8 x 4 cm*, *wand 2 mm*, en woorden als hoog, laag, klein, groot, breed en smal. Een getal wint altijd van een woord.

## De printcontrole

- **Dicht:** elk onderdeel is één gesloten, waterdicht geheel (elke rand precies twee keer). Zo kijkt een slicer ook.
- **Wanddikte:** de echte dunste plek, ook tussen de punten van een ster of in een groef. Onder 0,8 mm is het ✖, want dan zijn er geen twee lijnen van een 0,4-spuitmond meer. Onder 1,2 mm is het ⚠.
- **Overhang:** vlakken die schuiner dan 45° naar beneden hangen, zoals ze op het bed liggen. Een plat plafond, zoals boven een holle voetring, noemt hij een brug.
- **Omvallen:** hij rekent het zwaartepunt uit en hoe ver je het ding kunt kantelen voordat het omvalt. Onder 12° is het ✖ en onder 22° ⚠. Bij hoog en smal raadt hij een brim aan.
- **Printbed:** past alles op 270 × 270 × 270 mm (Snapmaker U1)? Een andere maat stel je in bij *3. Printer*. Is het groter, dan splitst de demo het in delen (zie hieronder) en meldt hij hoeveel delen en platen het worden.
- **Tips:** waxinelichtjes en kaarsen alleen met **LED** (PLA wordt zacht bij ongeveer 60 °C), PLA is niet voedselveilig, en print een vaas voor water met 3 of meer wanden.

## Te groot voor de U1? Splitsen in delen

Het bed van de Snapmaker U1 is 270 × 270 × 270 mm (officiële maat). Typ je iets groters, bijvoorbeeld *vierkante doos met deksel 35 x 35 x 15 cm*, dan knipt de demo het vanzelf in stukken die je los print en daarna in elkaar zet. Dat staat standaard aan; je zet het uit bij *2. Bijstellen* met het vinkje **Te groot voor de U1 → splitsen in delen**.

- **Zo min mogelijk stukken.** Hij zoekt de kleinste verdeling waarbij elk stuk op het bed past, met 5 mm marge rondom. Een lang, smal ding (zoals een boekenlegger van 30 cm) legt hij eerst schuin op het bed; dan hoeft het niet in stukken.
- **Wat kan hij splitsen?** Bakjes en dozen (met of zonder deksel, ook met vakken), dienbladen en platte vormen zoals een grote onderzetter. Een hoge vaas of pot knipt hij in **ringen**. Wat hij niet splitst, zegt hij er duidelijk bij: een mok of kopje met oor (de naad zou door het oor gaan), een scheve of schuin afgesneden vorm, een kaarsenhouder, en een ronde vorm die te breed is.
- **Het deksel** wordt op dezelfde lijnen geknipt als de bak, zodat deksel-deel d1 boven bak-deel 1 ligt.

### De verbindingen

- **Zwaluwstaart-puzzel (standaard, het sterkst).** De naad loopt als een puzzelrand door de bodem. Bij elke wand maakt hij de wand aan de binnenkant 8 mm dikker, met daarin nog een zwaluwstaart. Je schuift de delen **van bovenaf** in elkaar: dan haken ze vast en kun je ze niet meer uit elkaar trekken. De lijm hoeft ze alleen nog op hun plek te houden.
- **Paspennen (bij bakken en dozen).** Een rechte naad met pennetjes van Ø 4 mm die vast aan één deel zitten, en gaten in het andere deel. Ze zitten in de dikkere wandstrook en in een lage rib over de bodem. Zet eerst de delen van één rij in elkaar en schuif daarna de rijen tegen elkaar.
- **Ringen (hoge vaas).** Elke ring krijgt bovenin een kraag van 10 mm die in de ring erboven schuift. De kraag loopt onderaan schuin uit de wand, zodat hij zonder support te printen is.
- **Speling:** 0,2 mm per kant (in te stellen van 0,1 tot 0,4 mm). Zit het te strak, neem 0,25–0,3 mm. Zit het te los, neem 0,15 mm.
- **Lijmgoot:** een smalle extra ruimte van 0,4 mm in de naad, aan de binnenkant (bij platte vormen aan de onderkant). Daar laat je dunne secondelijm in lopen.
- **Nummers:** elk deel heeft zijn nummer in de bodem aan de binnenkant (1, 2, 3 …). De deksel-delen heten d1, d2 … en hebben hun nummer aan de binnenkant van het deksel. Bij platte vormen staat het nummer gespiegeld aan de onderkant. Het **bouwplan** (SVG of PNG) laat zien welk deel waar hoort.

### Lijm (PLA en PETG)

- **Secondelijm (CA)**, liefst de gel-soort, met een **activatorspray**: snel en sterk genoeg voor een doos.
- **2K-epoxy** (5- of 30-minutenlijm): het sterkst, en hij vult kleine kiertjes. Goed voor iets dat zwaar wordt.
- Voor PLA bestaat ook speciale **3D-printlijm**.
- Altijd eerst **droog passen**. Daarna lijmen, de delen stevig tegen elkaar drukken en vastzetten met tape of lijmklemmen. Even laten uitharden voordat je de doos gebruikt.

### Printen

- **3MF voor de U1:** alle delen in één bestand, verdeeld over platen (plaat 1, plaat 2 …), zoals Snapmaker Orca platen naast elkaar zet. Opent je slicer de platen niet goed, gebruik dan de **ZIP**: daarin zit één 3MF per plaat, een STL per deel, het bouwplan en een korte uitleg.
- De doos van 35 × 35 × 15 cm wordt 8 delen: 4 bak-delen van 181 × 181 × 150 mm en 4 deksel-delen van 181 × 181 × 8 mm. Elk deel is te groot om er twee naast elkaar op het bed te leggen, dus het zijn 8 platen.
- Geef je bij een grote doos geen hoogte op, dan kiest hij er zelf een (bij 35 × 35 cm wordt dat 15 cm). Bij grote bakken maakt hij de wand en bodem 3 mm dik en het deksel 3 mm, zodat het stevig blijft.

## Printen en snijden

- **3MF (U1):** elk onderdeel is een eigen object, al naast elkaar op het bed. Een deksel ligt met de bovenkant op het bed en de rand omhoog, dan is er geen support nodig. Het deksel is gespiegeld gemaakt, dus omgedraaid past hij precies, met 0,35 mm speling.
- PLA, 0,2 mm lagen en 2 tot 3 wanden. Bij een vaas voor water neem je 3 of meer wanden.
- **SVG (xTool):** op ware grootte in mm. **Rood** is de snijlijn. **Blauw gestippeld** is waar het ding staat, of bij een plat ding de rand om te graveren of te scoren. Open hem in xTool Creative Space en zet elke laag op snijden of graveren.

## Goed om te weten

- Het is een woordenlijst en geen taalmodel. Een zin als "iets moois voor oma" kent hij niet. Begin bij twijfel met het ding (*vaas*, *bakje*) en voeg kenmerken en maten toe.
- Nog niet mogelijk: tekst of namen op het ding, schroefdraad, scharnieren, tuiten, patronen of texturen, en kleuren of materialen. Die woorden laat hij zien onder *Kan ik (nog) niet*.
- Het oor van een mok is een boog. Die lukt meestal zonder support. De printcontrole meldt het wel als overhang.
- Een vaas staat op tafel steviger met water erin. De controle rekent met een lege vaas.
- Het splitsen is op de computer gecontroleerd (elk deel dicht, op het bed, en de delen passen met de gekozen speling). Op een echte printer is het nog niet uitgeprobeerd. Print bij een nieuwe speling eerst twee kleine stukjes om te voelen of het goed past.
- Splitsen in de hoogte kan alleen bij vazen en potten (ringen). Een bak die hoger is dan het bed splitst hij niet.

## Licentie en dank

- Idee: [saymake](https://github.com/kinglet-dev/saymake) van Kinglet, met een **MIT-licentie**. Het idee is om gewone woorden te lezen als object, kenmerken en maten, er een parametrische vorm van te maken met schuifjes en printcontroles, en te laten zien hoe de woorden gelezen zijn. saymake is in het Engels en geschreven in Go/WebAssembly. Deze Nederlandse versie is **opnieuw geschreven in JavaScript**: er is geen code, woordenlijst of vorm van saymake overgenomen. De naam en het logo van Kinglet horen niet bij deze demo.
- 3D-rekenwerk: [Manifold](https://github.com/elalish/manifold) 3.5.4 (Apache-2.0). Beeld: [three.js](https://threejs.org) 0.186.1 (MIT). Beide worden geladen via jsDelivr.

## Bestanden

- `index.html`: de pagina
- `app.js`: schuifjes, 3D-beeld en downloads
- `parse.js`: de Nederlandse woordlezer (woorden en maten naar ding en kenmerken)
- `shapes.js`: de vormen (Manifold), de printcontrole en de export naar STL, 3MF (ook met meerdere platen), SVG en ZIP
- `split.js`: het splitsen in delen: puzzelnaden, paspennen, ringen met kraag, nummers, platen en het bouwplan
- `screenshot.png`
