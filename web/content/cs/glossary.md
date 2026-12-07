<!-- Slovníček pojmů. -->

## parcela | Parcela

Pozemek zapsaný v katastru nemovitostí, s vlastním číslem a hranicemi. Aplikace hodnotí celé parcely.

## bpej | BPEJ

Bonitovaná půdně ekologická jednotka: pětimístný kód, který popisuje půdu na daném místě – podnebí, typ půdy, svažitost a orientaci svahu, hloubku a kamenitost.

Z kódu BPEJ se odvozuje cena zemědělské půdy a její třída ochrany. Čtvrtá číslice kódu popisuje terén: kombinaci sklonu a orientace svahu. Viz téma [[topics:bpej_north|BPEJ nerozliší sever od východu]].

## zpf | Třída ochrany zemědělské půdy

Pět tříd (I až V) podle kvality půdy. Půdu I. a II. třídy lze podle zákona odejmout zemědělství jen výjimečně.

Třídu přiřazuje Státní pozemkový úřad ke každé BPEJ. Aplikace ji přebírá přímo, nic nepřepočítává.

## chko | CHKO

Chráněná krajinná oblast: rozsáhlé území s cennou krajinou, rozdělené do zón I–IV podle přísnosti ochrany.

## natura | Natura 2000

Soustava území chráněných podle práva Evropské unie: evropsky významné lokality (EVL) a ptačí oblasti (PO).

## mzchu | MZCHÚ

Maloplošné zvláště chráněné území: národní přírodní rezervace a památky, přírodní rezervace a památky.

## vn | Vysoké napětí (VN)

Elektrická vedení 1–52 kV (běžně 22 kV). Menší solární elektrárna se připojuje právě k nim, ne k velmi vysokému napětí.

## dmr5g | DMR 5G

Digitální model reliéfu ČR 5. generace (ČÚZK): výška terénu změřená leteckým laserovým skenováním. Z něj lze spočítat sklon a orientaci svahu přesněji než z BPEJ.

## zabaged | ZABAGED®

Základní báze geografických dat ČR (ČÚZK): podrobná státní mapa silnic, vedení, budov, vodstva a dalších prvků.

## osm | OpenStreetMap

Otevřená mapa světa, kterou tvoří dobrovolníci. U vedení obsahuje i napětí, které ve ZABAGED chybí.

## normalizace | Převod na stupnici 0–1

Vlastnosti mají různé jednotky (metry, třídy, kategorie). Aby se daly sečíst, převede se každá na stupnici od 0 (nejhorší) do 1 (nejlepší).

Jak přesně – podle nejlepší a nejhorší parcely v území, nebo podle pevných hranic v metrech – je samo o sobě rozhodnutí, které mění výsledek.

## vahy | Váhy

Kolik která vlastnost (připojení, silnice, terén, půda, odstup od budov) přispívá k celkovému hodnocení. Součet vah je vždy 1.

## wlc | Vážený součet

Celkové hodnocení parcely = součet (váha × hodnota vlastnosti na stupnici 0–1). Odborně „weighted linear combination“ (WLC).

## skryty | Skrytý předpoklad

Rozhodnutí při převodu záměru na výpočet, které na výsledné mapě není vidět – hranice, zdroj dat, způsob měření nebo převodu. Různé rozumné volby dávají různé, ale stejně „správné“ mapy.
