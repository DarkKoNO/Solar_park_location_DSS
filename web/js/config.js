// Nastavení aplikace. Zdroj dat parcel, sousednosti a kontextových vrstev: lokální kopie web/data/ (výchozí,
// data jsou v repozitáři, ~13 MB) nebo hostovaná služba serviceUrl (FeatureServer z outputs/publish/sluzba.json,
// veřejná, anonymní přístup). Volba v Nastavení → Data (localStorage), jednorázově ?data=local|service v URL.
// model.json (předvolby, číselníky) je vždy lokální.
export const CONFIG = {
  defaultData: "local",
  serviceUrl: "https://gis.czu.cz/serverhs/rest/services/Hosted/IHSI2027_FVE_parcely/FeatureServer",
  localData: "data/",
  // podklady ČÚZK v S-JTSK (EPSG:5514), veřejné
  basemaps: {
    ztm: "https://ags.cuzk.gov.cz/arcgis1/rest/services/ZTM/MapServer",
    ortho: "https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO/MapServer",
  },
  // názvy vrstev ve službě (07_publish.py) → klíč v aplikaci
  serviceLayers: {
    parcels: "Parcely – výsledky a vstupy modelu",
    neighbors: "Sousednost parcel",
    uzemi: "Studijní území",
    ku: "Katastrální území",
    vedeni: "Elektrická vedení (ZABAGED, napětí z OSM)",
    osm_vedeni: "Elektrická vedení (OSM)",
    silnice: "Silnice a dálnice (ZABAGED)",
    chko: "CHKO",
    chko_zony: "Zóny CHKO",
    mzchu: "MZCHÚ",
    evl: "Natura 2000 – EVL",
    po: "Natura 2000 – PO",
    bpej: "BPEJ",
    dem_c4: "Nevhodný terén podle DMR 5G",
    h9_regiony: "H9 – Locate Regions",
  },
};
