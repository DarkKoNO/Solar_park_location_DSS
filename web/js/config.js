// Nastavení aplikace. serviceUrl = FeatureServer z outputs/publish/sluzba.json: parcely, sousednost a kontextové
// vrstvy se čtou ze služby (veřejná, anonymní přístup). null nebo ?data=local v URL = lokální kopie web/data/.
// model.json (předvolby, číselníky) je vždy lokální.
export const CONFIG = {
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
