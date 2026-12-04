# 23 · Lenticulair (flip-kaartje van 2 of 3 foto's)

Maak een kaartje dat van beeld wisselt als je het kantelt. Je kiest 2 of 3 foto's, stelt de lens (LPI), de printresolutie en het kaartformaat in en krijgt:

1. **Een geweven PNG op ware grootte** voor de UV-printer (xTool O1 Omni). De foto's zijn in dunne strookjes door elkaar gevlochten, precies passend bij de lens, met de afmeting in het bestand (pHYs-blok).
2. **Een testplaat om de lens te ijken**: 13 blokken van −1,5% tot +1,5% LPI in stappen van 0,25%, elk met het LPI-getal erbij. Print hem, leg het lensvel erop en kies het blok dat egaal zwart of egaal wit is.
3. **Een kaartstandaard voor de Snapmaker U1** als STL en 3MF: een blokje met een schuine gleuf die past op de dikte van je kaart (print + lens), de breedte van de kaart en een vingergat om hem eruit te halen.
4. **Een live simulatie** (kantelen met een schuif, met de muis of automatisch) en een uitvergroting van het echte bestand, zodat je de strookjes ziet.

**Let op:** de lenticulaire lensvellen moet je er zelf bij kopen. Vraag de verkoper om de exacte LPI en de dikte.

![screenshot](screenshot.png)

## Bekijken

- Live: https://tech-demos-henna.vercel.app/23-lenticulair/
- Lokaal: open `index.html` in je browser, of draai in deze map `python3 -m http.server` en ga naar http://localhost:8000. (Een webserver is het zekerst, want de pagina laadt modules. Je hebt internet nodig voor Manifold en three.js van jsDelivr.)

## Gebruiken met de Omni en de U1

1. **Foto's:** tik op een vak, sleep foto's erin of plak ze (Ctrl/⌘+V). Werkt ook in Safari op iPhone en iPad. Grote foto's worden verkleind, de draaiing uit de camera wordt overgenomen en HEIC wordt zo nodig omgezet. Sleep in een vak om de foto te verschuiven, zoom met de schuif. Beeld 3 is optioneel. *Voorbeeldfoto's* laat het zonder eigen foto's zien.
2. **Instellingen:** kies de LPI van je lens (40, 50, 60, 75, 100 of eigen waarde), de dpi (de Omni print 720 × 1440 dpi; 720 dpi is de aanbevolen keuze), het kaartformaat (63 × 88, 100 × 150 of eigen maat) en de richting: *verticaal* voor een flip bij links/rechts kantelen, *horizontaal* voor omhoog/omlaag.
3. **Ijken:** download de testplaat, print hem op dezelfde manier als je kaart (zelfde dpi en richting), leg het lensvel erop met de ribbels in de richting van de strookjes en kantel. Kies het blok dat over de hele breedte egaal is, kies het in de lijst en druk op *Gebruik deze LPI*.
4. **Printen:** download de geweven PNG, zet in xTool Studio de grootte op precies het kaartformaat en schaal niet: elke afwijking verandert de steek. Print direct op de achterkant van de lens (kies *gespiegeld*), of print los en lamineer achter de lens (kies *niet gespiegeld*). Zet bij print op de lens een dekkende witte laag achter de kleuren.
5. **Standaard (U1):** vul de dikte van je kaart in (lens + bedrukt materiaal, bijvoorbeeld 0,4 + 0,6 = 1,0 mm), kies speling en hoek en download de STL of 3MF. Open de 3MF in Snapmaker Orca. Hij print met de onderkant op het bed, zonder support. Het hele ontwerp is gecontroleerd op dicht zijn.

## Hoe het werkt

- Per lens (afstand = dpi / LPI pixels, meestal geen geheel getal) wordt de ruimte in N gelijke strookjes verdeeld, één per beeld. Een pixel dat over een strookgrens valt, krijgt van elk beeld het stuk dat erin valt. Zo blijft de steek op de exacte afstand en schuift er niets uit de pas door afronden.
- Het grote bestand wordt in banden getekend zodat het ook met weinig geheugen kan. Op iPhone en iPad is de grens van een canvas ca. 16,7 megapixel; de pagina waarschuwt als je erboven komt.
- De PNG's krijgen een pHYs-blok met de dpi, zodat de afmeting in mm klopt.
- Gespiegeld printen draait het hele geweven bestand om, zodat je er door de lens naar kijkt zoals bedoeld.
- De standaard is een blok met een gleuf die als een kaartje van `dikte + speling` breed is, schuin achterover gezet en gemaakt met [Manifold](https://github.com/elalish/manifold) 3.5.4. De diepte van het blok volgt de hoogte van de kaart, zodat hij niet omvalt.

## Licentie en dank

- Idee en inspiratie: [Aetherlens](https://github.com/AetherXRLab/aetherlens) van AetherXRLab, een gratis lenticulaire patroonmaker (50/75 LPI, 2/3 beelden, A4/A3). Aetherlens heeft de **MIT-licentie** (Copyright (c) 2026 AetherXRLab). Er is **geen code overgenomen**: het inweven, de testplaat, de standaard en de bediening zijn zelf geschreven. De MIT-tekst van Aetherlens staat hieronder voor wie er iets uit hergebruikt:

  > MIT License
  >
  > Copyright (c) 2026 AetherXRLab
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy
  > of this software and associated documentation files (the "Software"), to deal
  > in the Software without restriction, including without limitation the rights
  > to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  > copies of the Software, and to permit persons to whom the Software is
  > furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all
  > copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  > IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  > FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  > AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  > LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  > OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
  > SOFTWARE.

- 3D-rekenwerk: [Manifold](https://github.com/elalish/manifold) 3.5.4 (Apache-2.0). 3D-beeld: [three.js](https://threejs.org) 0.186.1 (MIT). HEIC-omzetting indien nodig: [heic2any](https://github.com/alexcorvi/heic2any) 0.0.4 (MIT). Alles wordt van jsDelivr geladen; er zijn geen API-sleutels nodig en er wordt niets geüpload.

## Bestanden

- `index.html`: de pagina
- `app.js`: bediening, foto's laden, voorbeeld, controle en downloads
- `lens.js`: het inweven van de beelden, de LPI-testplaat en PNG-metadata
- `solid.js`: de kaartstandaard (Manifold), STL en 3MF
- `screenshot.png`
