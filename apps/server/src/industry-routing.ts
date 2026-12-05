export type IndustryRoute = {
  sourceAllowlist: readonly string[];
  preferredMinistries: readonly string[];
  preferredTags: readonly string[];
  dataStoreGroup: string;
};

const MOJ_HOST = "www.moj.go.jp";

const ROUTES: Record<string, IndustryRoute> = {
  agriculture: route(
    ["www.maff.go.jp", "asat-nca.jp", MOJ_HOST],
    ["maff", "moj"],
    ["agriculture", "ssw_1"],
  ),
  fishery: route(
    ["www.jfa.maff.go.jp", "suisankai.or.jp", "www.maff.go.jp", MOJ_HOST],
    ["jfa", "maff", "moj"],
    ["fishery", "ssw_1"],
  ),
  food_manufacturing: route(
    ["www.maff.go.jp", "otaff1.jp", MOJ_HOST],
    ["maff", "moj"],
    ["food_manufacturing", "ssw_1"],
  ),
  food_service: route(
    ["www.maff.go.jp", "otaff1.jp", MOJ_HOST],
    ["maff", "moj"],
    ["food_service", "ssw_1"],
  ),
  manufacturing: route(
    ["www.meti.go.jp", "www.sswm.go.jp", MOJ_HOST],
    ["meti", "moj"],
    ["manufacturing", "industrial_products_manufacturing", "ssw_1"],
  ),
  industrial_products_manufacturing: route(
    ["www.meti.go.jp", "www.sswm.go.jp", MOJ_HOST],
    ["meti", "moj"],
    ["industrial_products_manufacturing", "manufacturing", "ssw_1"],
  ),
  electronics: route(
    ["www.meti.go.jp", "www.sswm.go.jp", MOJ_HOST],
    ["meti", "moj"],
    ["industrial_products_manufacturing", "manufacturing", "electronics", "ssw_1"],
  ),
  construction: route(
    ["www.mlit.go.jp", "jac-skill.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["construction", "ssw_1"],
  ),
  nursing_care: route(["www.mhlw.go.jp", MOJ_HOST], ["mhlw", "moj"], ["nursing_care", "ssw_1"]),
  building_cleaning: route(
    ["www.mhlw.go.jp", "www.j-bma.or.jp", MOJ_HOST],
    ["mhlw", "moj"],
    ["building_cleaning", "ssw_1"],
  ),
  linen_supply: route(["www.mhlw.go.jp", MOJ_HOST], ["mhlw", "moj"], ["linen_supply", "ssw_1"]),
  automobile_repair: route(
    ["www.mlit.go.jp", "www.jaspa.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["automobile_repair", "ssw_1"],
  ),
  automobile_maintenance: route(
    ["www.mlit.go.jp", "www.jaspa.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["automobile_maintenance", "automobile_repair", "ssw_1"],
  ),
  aviation: route(
    ["www.mlit.go.jp", "exam.jaea.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["aviation", "ssw_1"],
  ),
  lodging: route(
    ["www.mlit.go.jp", "caipt.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["lodging", "ssw_1"],
  ),
  accommodation: route(
    ["www.mlit.go.jp", "caipt.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["accommodation", "lodging", "ssw_1"],
  ),
  shipbuilding: route(
    ["www.mlit.go.jp", "www.classnk.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["shipbuilding", "ssw_1"],
  ),
  automobile_transportation: route(
    ["www.mlit.go.jp", "www.classnk.or.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["automobile_transportation", "ssw_1"],
  ),
  railway: route(["www.mlit.go.jp", MOJ_HOST], ["mlit", "moj"], ["railway", "ssw_1"]),
  logistics_warehouse: route(
    ["www.mlit.go.jp", MOJ_HOST],
    ["mlit", "moj"],
    ["logistics_warehouse", "ssw_1"],
  ),
  forestry: route(
    ["www.rinya.maff.go.jp", "www.zenmori.org", MOJ_HOST],
    ["rinya", "maff", "moj"],
    ["forestry", "ssw_1"],
  ),
  wood_products: route(
    ["www.rinya.maff.go.jp", "www.zenmoku.jp", MOJ_HOST],
    ["rinya", "maff", "moj"],
    ["wood_products", "ssw_1"],
  ),
};

function route(
  sourceAllowlist: readonly string[],
  preferredMinistries: readonly string[],
  preferredTags: readonly string[],
): IndustryRoute {
  return { sourceAllowlist, preferredMinistries, preferredTags, dataStoreGroup: "visa_legal_core" };
}

export function sourceAllowlistForIndustry(industry: string | undefined): readonly string[] {
  if (industry === undefined) return ["*.go.jp"];
  return ROUTES[industry]?.sourceAllowlist ?? ["*.go.jp"];
}

export function routeForIndustry(industry: string | undefined): IndustryRoute {
  if (industry === undefined) {
    return route(["*.go.jp"], ["moj"], ["ssw_1", "procedure"]);
  }
  return ROUTES[industry] ?? route(["*.go.jp"], ["moj"], ["ssw_1", "procedure"]);
}
