<!-- Vrstvy mapy: co to je, odkud, z kdy, proč je důležitá pro záměr. Klíče = klíče vrstev v aplikaci. -->

## parcels | Parcely (barevné plochy)

Pozemky orné půdy a trvalých travních porostů ze studijního území. Barva ukazuje, jak dobře parcela odpovídá záměru; šrafované parcely jsou vyřazené.

**Odkud:** katastrální mapa ČÚZK, stav k 7. 12. 2026. **Proč:** o stavbě se rozhoduje po pozemcích, proto se hodnotí celé parcely, ne body nebo čtverce mapy.

## vn | Vedení vysokého napětí (VN)

Elektrická vedení s napětím 1–52 kV, ke kterým se menší elektrárna obvykle připojuje. Čím blíž, tím levnější připojení.

**Odkud:** trasy vedení ze základní mapy ZABAGED® (ČÚZK); údaj o napětí ze ZABAGED chybí, proto je převzatý z OpenStreetMap tam, kde se trasy shodují. **Z kdy:** stažení 7. 12. 2026. **Pozor:** úseky, u kterých se napětí nepodařilo spolehlivě převzít, se nepočítají.

## lines | Všechna vedení (ZABAGED)

Všechna elektrická vedení bez ohledu na napětí, včetně velmi vysokého napětí, ke kterému se malá elektrárna připojit nemůže.

**Odkud:** ZABAGED® (ČÚZK), 2026. **Proč je v mapě:** ukazuje, co by se stalo, kdyby se „připojení do sítě“ měřilo ke každému vedení.

## osm | Vedení podle OpenStreetMap

Vedení vysokého napětí tak, jak je zakreslili dobrovolníci v OpenStreetMap.

**Odkud:** © přispěvatelé OpenStreetMap (licence ODbL), výřez ČR ke 7. 12. 2026. **Proč:** jiný zdroj téhož jevu – porovnáním je vidět, jak výsledek závisí na volbě dat.

## roads | Silnice

Silnice a dálnice; blízkost silnice usnadňuje stavbu i údržbu.

**Odkud:** ZABAGED® (ČÚZK), 2026. Místní a polní cesty se nepočítají.

## chko | Chráněná krajinná oblast (CHKO)

Velké chráněné území s cennou krajinou – zde CHKO Český kras. Výchozí nastavení parcely v CHKO vyřazuje.

**Odkud:** AOPK ČR, databáze chráněných území, 2026. **Pozor:** zákon stavbu v CHKO automaticky nezakazuje (záleží na zóně), vyřazení celé CHKO je výklad záměru „žádný zásah do chráněné přírody“.

## zones | Zóny CHKO

CHKO se dělí na zóny I (nejpřísnější) až IV. V nejpřísnějších zónách je stavba prakticky vyloučená, v zóně IV běžná.

**Odkud:** AOPK ČR, 2026. Pohled s parametry umožňuje vyřadit jen zóny I a II.

## evl | Natura 2000 – evropsky významné lokality

Území chráněná podle práva EU kvůli vzácným druhům a stanovištím.

**Odkud:** AOPK ČR, 2026. Parcely, které do nich zasahují, se vyřazují.

## mzchu | Maloplošná chráněná území

Přírodní rezervace a památky (např. NPR Karlštejn, NPR Koda) – malá, ale přísně chráněná území.

**Odkud:** AOPK ČR, 2026.

## ku | Katastrální území

Hranice katastrálních území: Zadní Třebaň a čtyři sousední (Hlásná Třebaň, Běleč u Litně, Řevnice, Svinaře).

**Odkud:** katastrální mapa ČÚZK, 2026.

## regions | Oblasti H9 (Locate Regions)

Souvislé oblasti, které vybral standardní nástroj ArcGIS Pro. Nerespektují hranice parcel – ukazují, jak jinak „pozemek“ chápe rastrový postup.

**Odkud:** výpočet tohoto projektu (skript 03b_h9_rastr.py) ze stejných dat.

## ortho | Ortofoto

Letecký snímek krajiny – pro kontrolu, jak místo skutečně vypadá.

**Odkud:** ČÚZK, ortofoto ČR (mapová služba).
