# 26 · Foto naar 3D-figuur

Maak van **één foto** een compleet 3D-model met een gratis AI-model op Hugging Face, bekijk het live in 3D en download een **waterdichte, printklare STL of 3MF** voor de **Snapmaker U1**, met een platte voet of een ronde sokkel. Daarna kun je hem verven met Posca of acryl. Geen account, geen API-sleutel, geen kosten.

Live: https://tech-demos-henna.vercel.app/26-foto-naar-3d/

## Gebruiken

1. Open de live link en klik op **Foto kiezen** (JPG, PNG, WEBP of iPhone-HEIC; slepen kan ook) of op **Voorbeeldfoto** (een uiltje dat met AI is gemaakt).
2. Je browser haalt de achtergrond weg (BiRefNet lite via WebGPU, anders ormbg; de eerste keer wordt het model eenmalig gedownload, ongeveer 45–100 MB).
3. Klik op **Maak 3D-model**. De uitsnede gaat naar een gratis Hugging Face-Space. In **Automatisch** probeert de demo eerst BLIP-3D, dan TRELLIS.2 en dan TRELLIS, en meldt bij elke stap wat er gebeurt (wachtrij, bezig, GPU-tijd op). Een model kost ongeveer een halve tot een paar minuten.
4. Stel de **hoogte in mm** in (20–250 mm, zonder voet), kies **Platte voet**, **Ronde sokkel** of **Geen voet**, en zo nodig het **detail** en **Draaien op de voet** (als de voorkant niet naar je toe staat).
5. Download de **3MF** (aanrader) of de **STL**. In de 3MF zijn de figuur en de voet twee losse lichamen binnen één object; zo kun je ze in de slicer een eigen kleur of printkop geven. De STL is één geheel.

Lukt het maken niet, bijvoorbeeld omdat je gratis GPU-tijd op is? Open dan een Space via de link in de demo, maak het model daar, download de GLB en laad hem met **Eigen GLB laden**. Met **Voorbeeldresultaat laden** zie je meteen hoe het werkt (een uiltje dat eerder met TRELLIS is gemaakt).

## Wat er onder de motorkap gebeurt

- Het AI-model levert een 3D-model met kleur (GLB). Dat is meestal niet dicht genoeg om te printen.
- Je browser maakt er een massieve vorm van: de buitenkant wordt in kleine blokjes (voxels) getekend, kleine gaatjes worden gedicht, de binnenkant wordt gevuld en met *marching cubes* komt er een glad, gesloten oppervlak uit.
- **Manifold** (manifold-3d) controleert dat de vorm echt dicht is, vereenvoudigt hem, maakt de voet en voegt alles samen.
- Getest: de STL's en 3MF's van het voorbeeld zijn volgens trimesh waterdicht, met één lichaam per onderdeel.

## Beperkingen

- **Gratis GPU-tijd (ZeroGPU):** zonder account heb je per internetverbinding maar een paar minuten GPU-tijd. Dat is genoeg voor ongeveer één model; daarna moet je even wachten. De demo laat zien hoeveel er nog over is als de Space dat meldt.
- **BLIP-3D** vraagt 270 seconden GPU per model en **Microsofts eigen TRELLIS.2-Space** 360 seconden. Dat staat Hugging Face alleen toe met een betaald PRO-abonnement, dus zonder PRO lukt het daar niet. De demo probeert ze wel (dat kost een paar seconden) en valt dan terug.
- **TRELLIS.2 (kopie van cpuai)** werkt alleen als je gratis GPU-tijd nog (bijna) vol is (180 + 120 seconden).
- **TRELLIS (community-Space)** werkt wél zonder account: ongeveer 30 seconden, 120 seconden aangevraagd.
- Hoe het model aan de achterkant en onderkant uitpakt, verzint de AI zelf. Dunne stukjes kunnen dikker worden of verdwijnen; kies dan **Fijn**.
- De printversie is massief; de slicer maakt er met vulling een lichte print van. Ik heb het nog niet op de U1 geprint.

## Licenties

- **BLIP-3D** (Salesforce AI Research): **CC BY-NC 4.0, alleen niet-commercieel**. Wat je met BLIP-3D maakt, mag je dus niet verkopen.
- **TRELLIS.2** en **TRELLIS** (Microsoft): **MIT**, ook commercieel te gebruiken (let wel op de licenties van de modellen en Spaces die ze gebruiken).
- In de browser: three.js (MIT), manifold-3d (Apache-2.0), fflate (MIT), @gradio/client (ISC), transformers.js (Apache-2.0) met BiRefNet lite (MIT) of ormbg (Apache-2.0), heic2any (MIT). Alles wordt van jsDelivr geladen.
- `voorbeeld-uil.jpg` is met AI gemaakt (geen echte persoon of merk). `voorbeeld-uil.glb` is daarvan met TRELLIS gemaakt.

## Bestanden

- `index.html`: de pagina
- `app.js`: foto laden, achtergrond weghalen, Spaces aanroepen, 3D-weergave, downloads
- `print.js`: van AI-model naar dichte printvorm (voxels, marching cubes, Manifold, voet, STL/3MF)
- `voorbeeld-uil.jpg`, `voorbeeld-uil.glb`: voorbeeldfoto en voorbeeldresultaat
- `screenshot.png`: schermafbeelding voor het NovoCrafts-menu
