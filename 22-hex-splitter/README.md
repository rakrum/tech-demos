# 22 · Hex-splitter (foto over een muur van zeshoeken)

Kies een foto en verdeel hem over een honingraat van zeshoekige tegels. Je stelt het aantal **rijen en kolommen** en de **tegelmaat in mm** in, schuift of zoomt de foto naar de goede plek en krijgt:

1. **Een PNG per tegel op ware grootte** voor de UV-printer (xTool O1 Omni): 300 dpi (of 600) met de echte afmeting in het bestand (pHYs), doorzichtig buiten de zeshoek en met een kleine uitloop (bleed, standaard 0,5 mm). Elke tegel apart, of alles in één **ZIP**.
2. **STL en 3MF voor de Snapmaker U1**: een blanco tegel of een lijstje met opstaande rand (breedte en hoogte instelbaar), eventueel met een uitsparing voor een UV-geprinte inlegtegel. De 3MF is een hele printplaat met tegels; bij het lijstje zijn Basis en Rand aparte onderdelen (twee kleuren).
3. **Een genummerd legplan** (R1K1 = rij 1, kolom 1, of gewoon 1, 2, 3 …) als PNG, zodat je weet welke tegel waar op de muur hoort.

Een **printcontrole** laat zien of een tegel op het bed van 270 × 270 mm past, hoeveel tegels er op één plaat gaan, hoe groot de muur wordt (in cm), of de foto scherp genoeg is en of de 3D-bestanden dicht zijn.

Alles gebeurt in je eigen browser. Er wordt niets geüpload, er zijn geen API-sleutels nodig en het kost niets.

![screenshot](screenshot.png)

## Bekijken

- Live: https://tech-demos-henna.vercel.app/22-hex-splitter/
- Lokaal: open `index.html` in je browser, of draai in deze map `python3 -m http.server` en ga naar http://localhost:8000. (Een webserver is het zekerst, want de pagina laadt modules. Je hebt internet nodig voor Manifold, three.js en JSZip van jsDelivr.)

## Gebruiken

1. **Foto:** klik op **Kies foto**, klik in het fotovak, sleep een foto ernaartoe of plak met Ctrl+V / Cmd+V. JPG, PNG, WebP en iPhone-foto’s (HEIC) werken. Of klik op *Voorbeeldfoto*. Sleep in het voorbeeld om de foto te verschuiven, scrol of knijp om te zoomen. *Vullen* bedekt de hele muur (randen worden bijgesneden), *Passend* laat de hele foto zien. Een HEIC die de browser niet zelf kan lezen, wordt in de pagina omgezet (heic2any). Zeer grote foto’s worden verkleind, zodat ze ook op Safari/iPhone in het geheugen passen.
2. **Honingraat:** kies rijen, kolommen en de tegelmaat. Je geeft de maat op als **vlak-tot-vlak** (afstand tussen twee evenwijdige zijden) of als **hoek-tot-hoek** (afstand tussen twee tegenover elkaar liggende punten, 15,5% groter bij dezelfde zeshoek). Kies *punt boven* of *vlakke kant boven*. De voeg is de ruimte tussen de tegels op de muur; de foto loopt er gewoon doorheen.
3. **UV-printer (O1 Omni):** kies of de hele tegel bedrukt wordt, of alleen het venster binnen de rand (voor een inlegtegel), stel de uitloop in en download de ZIP of één tegel. Importeer de PNG in xTool Studio en laat de grootte staan: die staat al in het bestand. Leg je geprinte tegel op zijn plek, lijn uit en print.
4. **3D-printer (U1):** kies *Blanco tegel* of *Lijstje*, de dikte, de rand en eventueel de uitsparing, en het aantal tegels op de plaat. Open de 3MF in Snapmaker Orca. Het lijstje print met de bovenkant omhoog, zonder support. Past de muur niet op één plaat, print dan meerdere platen (de printcontrole zegt hoeveel).
5. **Legplan:** download de PNG en hang de tegels op volgens de nummers. R1K1 zit linksboven.

## Hoe het werkt

- De indeling rekent in mm: een tegel met apothema *a* (halve vlak-tot-vlak) staat op afstand 2*a* + voeg van zijn buren; om de andere rij (of kolom) schuift een halve tegel op.
- De foto wordt als één groot plaatje over de hele muur gelegd en per tegel uitgeknipt, dus de foto sluit precies aan over de voegen heen.
- Tegel-PNG's worden op een canvas getekend op 300 dpi en krijgen een pHYs-blok (11811 pixels per meter), zodat de afmeting klopt.
- De 3D-tegels zijn zeshoek-prisma's gemaakt met [Manifold](https://github.com/elalish/manifold) 3.5.4; elk onderdeel is gecontroleerd op dicht zijn (elke rand precies twee keer).

## Licentie en dank

- Idee: [HexSplitter](https://github.com/ventus34/hex_splitter) van ventus34, een gratis browsertool die een foto over een zeshoekige fotomuur verdeelt. Dat project heeft **geen licentie**, dus er is **niets overgenomen**: dit is volledig eigen, opnieuw geschreven code, alleen met hetzelfde idee als inspiratie.
- 3D-rekenwerk: [Manifold](https://github.com/elalish/manifold) 3.5.4 (Apache-2.0). ZIP: [JSZip](https://stuk.github.io/jszip/) 3.10.1 (MIT/GPLv3). 3D-beeld: [three.js](https://threejs.org) 0.186.1 (MIT). Alle drie worden geladen via jsDelivr.

## Bestanden

- `index.html`: de pagina
- `app.js`: bediening, voorbeeld, downloads en printcontrole
- `hex.js`: indeling van de honingraat, foto-plaatsing en plaatindeling
- `render.js`: tekenen (voorbeeld, tegel-PNG, legplan) en PNG-metadata
- `solid.js`: 3D-tegels (Manifold), STL, 3MF en ZIP-hulpjes
- `screenshot.png`
