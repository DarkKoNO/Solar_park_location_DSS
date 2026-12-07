<!-- Souvislá témata do plovoucího okna. -->

## hidden | Proč dvě správné mapy dávají různé výsledky

Každá mapa v této aplikaci je spočítaná správně: data jsou pravdivá a výpočet bez chyby. Přesto se seznamy nejlepších parcel liší.

Důvodem jsou **skryté předpoklady** – rozhodnutí, která udělal ten, kdo záměr převedl na výpočet: kde leží hranice pro vyřazení, ze kterého zdroje se bere terén, jak se měří vzdálenost, co dělat, když chybí údaj o napětí vedení. Na výsledné mapě žádné z nich není vidět.

Uživatel, který vidí jen výsledek, nepozná, že mapa odpovídá jinému výkladu jeho záměru, než jaký měl na mysli. Proto aplikace ukazuje pravidla, vysvětlení a umožňuje předpoklady měnit.

## bpej_north | BPEJ nerozliší sever od východu

Čtvrtá číslice kódu BPEJ kombinuje sklon a orientaci svahu. V teplejších oblastech (klimatické regiony 0–5, kam patří celé studijní území) má vyhláška jen dvě skupiny orientace: **jih** a **„východ, západ nebo sever“**.

Pravidlo „vyřadit severní svahy nad mírný sklon“ proto z BPEJ nejde vyjádřit přesně – musí vyřadit i východní a západní svahy, nebo nevyřadit ani severní. Projekt zvolil první možnost (vyřazují se kódy 5, 7, 8 a 9).

Výškový model DMR 5G sever od východu odliší. Varianta „terén z výškového modelu“ ukazuje, jak se výsledek změní, když stejné pravidlo počítáme z přesnějšího zdroje.

## parcel_vs_raster | Parcela, nebo čtverec mapy?

Odborné nástroje GIS často počítají vhodnost ve čtvercích (rastr) a teprve na konci hledají souvislé oblasti. O stavbě se ale rozhoduje po parcelách.

Rozdíl není jen technický: v rastru se parcela částečně v chráněném území „rozdělí“ – chráněná část vypadne, zbytek se hodnotí dál. Při hodnocení po parcelách se vyřadí celá. Oba postupy jsou správné, odpovídají ale jinému výkladu věty „žádný zásah do chráněné přírody“.

## saved | Uložená nastavení

Uložit si můžete libovolné nastavení parametrů a později se k němu vrátit jedním klikem. Ukládá se jen nastavení – výsledek (pořadí parcel) se z něj vždy spočítá znovu a stejně.

Nastavení zůstanou v tomto prohlížeči i po zavření stránky. V jiném prohlížeči, na jiném počítači nebo po smazání dat prohlížeče je neuvidíte – proto je lze **exportovat** do jednoho souboru JSON a jinde **importovat** (tlačítkem nebo přetažením souboru na stránku). Stejné nastavení se neuloží dvakrát.

Ze seznamu uložených nastavení budou vycházet i pohledy pro porovnání dvou nastavení a porovnání parcel.
