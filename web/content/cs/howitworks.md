<!-- Jak to funguje – 5 kroků. Oddíl „## klíč | Nadpis“; první odstavec je krátké shrnutí kroku. -->

## intro | Jak to funguje

Aplikace hledá pozemky (parcely katastru nemovitostí), kde by šlo postavit menší solární elektrárnu na zemi. Postupuje v pěti krocích – stejně jako odborný mapový nástroj (GIS).

## s1 | 1. Záměr

Na začátku je věta, co chceme: levné připojení do sítě, žádný zásah do chráněné přírody, nebrat kvalitní zemědělskou půdu, vhodný terén.

Počítač této větě sám nerozumí. Každou její část je potřeba převést na konkrétní pravidlo s čísly – a právě při tom vznikají rozhodnutí, která na výsledné mapě nejsou vidět.

## s2 | 2. Data

Pro každou parcelu se změří, co o ní říkají veřejné mapy: jaká je tam půda, jestli leží v chráněném území, jak je svažitá a kam se svah obrací, jak daleko je elektrické vedení, silnice a budovy.

Data pocházejí z katastru nemovitostí a základní mapy (ČÚZK), z mapy půdy BPEJ (Státní pozemkový úřad), z databáze chráněných území (AOPK ČR) a z OpenStreetMap. Více u jednotlivých vrstev mapy (ikona i).

## s3 | 3. Vyřazení nevhodných

Parcely, které záměru zjevně odporují, se vyřadí: kvalitní půda, chráněná příroda, příkrý nebo severní svah, příliš malá plocha.

Každé vyřazení má pravidlo s hranicí – například „vyřadit, když je aspoň polovina parcely kvalitní půda“. Kde přesně hranice leží, je volba člověka, ne vlastnost dat.

## s4 | 4. Hodnocení

Zbylé parcely dostanou body za pět vlastností: blízkost vedení, blízkost silnice, terén, horší (levnější) půdu a odstup od budov.

Každá vlastnost se převede na stupnici 0 až 1 a body se sečtou podle vah – kolik která vlastnost „váží“. Výchozí váhy jsou stejné pro všech pět.

## s5 | 5. Pořadí

Parcely se seřadí podle součtu bodů a nejlepší se ukážou v seznamu a v mapě očíslované.

Mapa vypadá jednoznačně, ale stačí změnit jediné skryté rozhodnutí z kroků 1–4 a pořadí může být jiné – přesto bude stejně „správné“. O tom je celá tato aplikace: v pohledu s parametry si to můžete vyzkoušet.
