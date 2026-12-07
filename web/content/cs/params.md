<!-- Parametry: první odstavec = věta „o co jde“ (vždy viditelná v laickém pohledu), zbytek = „Proč na tom záleží“. Nadpis = laický název parametru. -->

## preset | Připravené varianty

Vyberte jednu z připravených variant výpočtu. Každá mění oproti výchozí právě jedno skryté rozhodnutí.

Varianty odpovídají rozhodnutím, která musí udělat každý, kdo záměr převádí na výpočet. Žádná z nich není chybná – liší se jen výkladem téže věty záměru. Porovnejte, jak se změní seznam nejlepších parcel.

## grid | Jak měříme „levné připojení do sítě“

Měříme vzdálenost parcely k elektrickému vedení. Otázka je, ke kterému.

Správně je to vedení vysokého napětí. Když ale tento údaj chybí, často se potichu použije něco jiného – například **vzdálenost k silnici** („vedení stejně vedou podél silnic“). Mapa pak vypadá stejně přesvědčivě, ale nahoře se objeví parcely u silnic, i když jsou daleko od sítě. Jiná náhrada – **všechna vedení** – zvýhodní parcely pod vedením velmi vysokého napětí, ke kterému se malá elektrárna připojit nemůže.

## measure | Odkud měříme vzdálenost

Vzdálenost k vedení, silnici a budovám lze měřit od nejbližšího okraje parcely, nebo od jejího středu.

U malé parcely je rozdíl zanedbatelný, u velké nebo protáhlé parcely i stovky metrů. Měření od okraje zvýhodní velké parcely, které se vedení jen dotknou rohem; měření od středu je naopak znevýhodní.

## terrain | Odkud bereme sklon a orientaci terénu

Vhodný terén je rovina nebo jižní svah. Údaj lze vzít z mapy půdy (BPEJ), nebo spočítat z přesného výškového modelu (DMR 5G).

BPEJ je hrubší a navíc v tomto území **nerozliší severní svah od východního nebo západního** – vyřazuje proto i svahy, které by vyhovovaly. Výškový model sever pozná, ale má vlastní hranice sklonu, které zvolil člověk. Pod tím: které kategorie terénu vyřadit a jaká část parcely musí být nevhodná, aby se vyřadila celá.

## soil | Kvalitní zemědělská půda

Půdu nejvyšší kvality (I. a II. třída ochrany) zákon chrání. Parcely s takovou půdou lze vyřadit, nebo jen hodnotit hůř.

Když se kvalitní půda jen „penalizuje“, může parcela s výbornou polohou skončit mezi nejlepšími, přestože záměr říká „nebrat kvalitní půdu“. Důležitá je i hranice: vyřazuje se, když kvalitní půda pokrývá aspoň zvolenou část parcely (výchozí polovinu).

## protected | Chráněná příroda

Parcely, které zasahují do chráněného území, se vyřadí. Otázka je, co se za chráněné území počítá a jak velký zásah stačí.

Výchozí nastavení vyřadí i celou chráněnou krajinnou oblast (CHKO Český kras). Zákon ale stavbu v CHKO nezakazuje plošně – záleží na zóně. Když se vyřadí jen nejpřísnější zóny I a II, nebo se CHKO nepočítá, vrátí se do hry desítky parcel. Druhá volba: kolik procent parcely musí do chráněného území zasahovat (1 % = téměř jakýkoli dotyk).

## area | Minimální velikost

Elektrárna potřebuje aspoň určitou plochu (výchozí 1 ha). Menší parcely se vyřadí.

Lze ale posuzovat i **skupinu sousedních vhodných parcel** dohromady – pak projdou i malé parcely, které spolu tvoří dost velký celek. Počet vhodných parcel se tím zmnohonásobí a seznam nejlepších se výrazně změní, i když každá parcela sama je menší než 1 ha.

## norm | Jak se vlastnosti převádějí na body

Vzdálenosti a kategorie se převádějí na stupnici 0 až 1, aby se daly sečíst.

Buď podle nejlepší a nejhorší parcely v území (pak „1“ znamená „nejlepší, co tu je“), nebo podle pevných hranic v metrech (např. vedení přímo u parcely = 1, 1 500 m a dál = 0). Totéž měření tak může dát jiné body – a jiné pořadí.

## weights | Důležitost jednotlivých vlastností

Posuvníky říkají, jak moc každá vlastnost ovlivní celkové hodnocení. Součet se vždy dopočítá na 100 %.

Výchozí stav dává všem pěti vlastnostem stejnou váhu – to je také rozhodnutí, ne „neutrální“ volba. Když zvýšíte váhu připojení do sítě, stoupnou parcely u vedení, i když mají horší terén nebo jsou blízko domů.

## topN | Kolik nejlepších parcel ukázat

Záměr chce 5–10 parcel. Tady zvolíte, kolik jich aplikace vyznačí.

## h9 | Jiný nástroj, stejný záměr

Tato varianta nepočítá s parcelami, ale se čtverci 10 × 10 m (postup standardního nástroje ArcGIS Pro). Na parcely se výsledek převede až na konci.

Proto se parcela, do které zasahuje chráněné území, nevyřadí celá – vyřadí se jen dotčené čtverce a zbytek se dál hodnotí. Živě jde měnit jen důležitost vlastností, minimální plochu a počet nejlepších.
