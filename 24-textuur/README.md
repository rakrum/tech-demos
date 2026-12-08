# 24 · Textuur op je print

**Live:** https://tech-demos-henna.vercel.app/24-textuur/

![Doosje met houtnerf en de naam RASHIED als stempel](screenshot.png)

## Wat doet het?

Je geeft een 3D-model een echte textuur op het oppervlak: **kartel** (grip voor een handvat), **grip**, **houtnerf**, **leer**, **carbon**, **honingraat**, **schubben**, **mandje** of **groeven**. Je kunt ook je **eigen logo of naam** als stempel op het model zetten, zoals een naam op een vaas of een logo op een doosje.

De textuur zit echt in de vorm: het oppervlak wordt een paar tienden van een millimeter naar buiten geduwd. Het is dus geen verf of print. Je krijgt een nieuwe **STL** of **3MF** die je gewoon in Snapmaker Orca slicet en print op de **Snapmaker U1**.

Alles gebeurt in je eigen browser. Je modellen en plaatjes worden nergens naartoe gestuurd.

## Openen

Klik op de live-link hierboven, op je computer of iPad. Je hoeft niets te installeren. Voor grote modellen werkt een computer het fijnst.

## Zo gebruik je het

1. **Kies een model.** Probeer eerst een voorbeeld: *Vaas*, *Handvat* of *Doosje*. Je kunt ook je eigen **STL** of **3MF** erin slepen of kiezen met *Eigen model kiezen…*. Bestanden zonder bestandstype (bijvoorbeeld uit een app of mail) werken ook.
2. **Kies een textuur.** Klik op een van de plaatjes. Met *Geen* krijg je alleen je stempel. Met *Eigen patroon* gebruik je je eigen plaatje als herhalend patroon (licht = hoog).
3. **Stel in.**
   - **Diepte**: hoe ver de textuur uitsteekt, in mm. 0,5–1 mm werkt meestal goed.
   - **Grootte van het patroon**: hoe groot één herhaling is, in mm.
   - **Draaien**: draait het patroon, bijvoorbeeld om houtnerf rechtop te zetten.
   - **Hoe leggen**: *Rondom* voor ronde dingen (vaas, handvat), *Per zijkant* voor hoekige dingen (doosje), *Automatisch* voor andere vormen.
   - **Waar**: *Overal*, *Alleen zijkanten*, of *Zelf kiezen*. Bij *Zelf kiezen* klik je in het 3D-beeld op een vlak; dat wordt oranje en krijgt textuur. Nog eens klikken zet het weer uit.
   - **Onderkant glad laten** (staat standaard aan): de onderkant blijft vlak, dus het model ligt goed op het bed.
   - **Bovenkant glad laten**: handig voor de rand van een vaas of het deksel van een doosje.
   - **Detail**: hoe fijn het model wordt opgedeeld. Kleiner is scherper, maar geeft meer driehoeken en een groter bestand.
4. **Eigen stempel (optioneel).** Kies een logo (PNG, JPG, SVG of iPhone-foto/HEIC) of typ een naam en klik op *Gebruik*. Donker wordt hoog; met *Omkeren* wordt licht hoog. Kies de plek (*Rondom* voor een vaas, of *Voorkant*, *Achterkant*, *Links*, *Rechts*, *Bovenop*) en stel breedte, hoogte, opzij schuiven en stempel-diepte in. De stempel ligt bovenop de textuur.
5. **Kijk in 3D.** Slepen draait, scrollen zoomt. Onder het beeld zie je het aantal driehoeken, de maat, hoe groot het bestand wordt en of het op het bed past. Bij heel veel driehoeken krijg je een waarschuwing.
6. **Download** een **3MF** (kleiner bestand, aanrader) of **STL** en open hem in Snapmaker Orca.

## Printtips voor de Snapmaker U1

- **Laaghoogte kleiner dan de diepte.** Bij 0,6 mm diepte werkt 0,12–0,16 mm laaghoogte goed. Met 0,28 mm lagen zie je een fijne textuur nauwelijks.
- **Minimaal ongeveer 0,4 mm diepte.** Daaronder valt veel textuur weg, zeker met een 0,4 mm-nozzle. Voor kartel op een handvat is 0,6–1 mm fijn.
- **De onderkant blijft vlak** als *Onderkant glad laten* aan staat. De textuur begint net boven de eerste laag, dus de eerste laag hecht goed.
- **Fijn patroon (bijv. kartel van 5 mm)** print het mooist op de zijkanten. Bovenop (plat) zie je het minder scherp.
- **Vase mode** kan ook met de vaas: zet in Orca *Spiral vase* aan. De textuur zit dan in de enkele wand.
- **Begin klein.** Print eerst een klein proefstuk (bijv. het handvat op 50 %) om te zien welke diepte en grootte je mooi vindt.

## Beperkingen

- **Nog niet echt geprint.** De bestanden zijn op de computer gecontroleerd (dicht, juiste kant naar buiten, past op het bed), maar nog niet op een echte U1 geprint.
- **Grote bestanden.** Een fijne textuur betekent veel driehoeken. Een vaas met kartel is al ongeveer 0,7 miljoen driehoeken: STL ~37 MB, 3MF ~8 MB. Boven 1,5 miljoen krijg je een waarschuwing; bij 6 miljoen stopt de demo met fijner maken.
- **Je eigen model moet dicht zijn.** Bij open randen werkt de textuur wel, maar moet de slicer het misschien repareren.
- **Scherpe binnenhoeken en een grote diepte** kunnen ervoor zorgen dat het oppervlak een beetje door zichzelf heen loopt. Orca lost dat meestal zelf op; anders de diepte verlagen.
- **Rondom-patroon** sluit naadloos rond de vaas. Bij *Draaien* met een andere hoek dan 0° kan er een naad ontstaan.
- **Minder dan BumpMesh.** Deze demo is een kleinere eigen versie. Het echte BumpMesh heeft o.a. 100+ texturen, kwast-selectie, lagen, maskers en een slimmere verfijning. Wil je meer, probeer dan https://bumpmesh.com.
- Het model wordt bij het inladen midden op het bed gezet met de onderkant op z = 0. Draaien of schalen doe je in Orca.

## Licentie en bronnen

- Gebaseerd op het idee en de werkwijze van **BumpMesh** van **CNC Kitchen (Stefan Hermann)**: https://github.com/CNCKitchen/stlTexturizer (live: https://bumpmesh.com). BumpMesh valt onder de **GNU AGPL-3.0**. Zie [LICENSE-BumpMesh-AGPL-3.0.txt](LICENSE-BumpMesh-AGPL-3.0.txt).
- De code van deze demo is opnieuw geschreven (kleiner, in `texturize.js`, `worker.js` en `app.js`) en valt ook onder de **AGPL-3.0**. De broncode staat openbaar op https://github.com/rakrum/tech-demos/tree/main/24-textuur.
- De textuurplaatjes in `textures/` komen uit BumpMesh (verkleind tot 512 × 512 pixels): *Knurling* (kartel), *Grip Surface* (grip), *Wood 1* (houtnerf), *Leather 2* (leer, gemaakt met Filter Forge), *Carbon Twill* (carbon), *Hexagons* (honingraat), *Fish Scales* (schubben), *Basket* (mandje, gemaakt met Filter Forge) en *Classic Flutes* (groeven).
- Bibliotheken via jsDelivr: [three.js](https://threejs.org) (MIT) voor het 3D-beeld, [fflate](https://github.com/101arrowz/fflate) (MIT) voor 3MF in- en uitpakken, [heic2any](https://github.com/alexcorvi/heic2any) (MIT) voor iPhone-foto's.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | de pagina |
| `app.js` | knoppen, 3D-beeld, plaatjes en downloads |
| `worker.js` | rekent op de achtergrond, zodat de pagina blijft reageren |
| `texturize.js` | de rekenkern: STL/3MF lezen, fijnmazig maken, textuur aanbrengen, STL/3MF schrijven |
| `textures/` | 9 textuurplaatjes (PNG, grijswaarden) |
| `LICENSE-BumpMesh-AGPL-3.0.txt` | licentie |
| `screenshot.png` | schermafbeelding |
