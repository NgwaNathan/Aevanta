import manifest from "./media-manifest.json";

/**
 * Every photographic slot on the site. Homepage slots are supplied by AEVANTA;
 * drop a file at the listed path and it appears automatically (the manifest is
 * regenerated before `dev` and `build`).
 */
export const media = {
  homeHero: { src: "/assets/aevanta/images/hero/home-hero.jpg", alt: "AEVANTA branded truck leaving a distribution terminal at dusk", hint: "Hero — branded AEVANTA truck, landscape ≥ 2400px" },
  homeFreight: { src: "/assets/aevanta/images/freight/home-freight.jpg", alt: "AEVANTA forklift operator loading a branded pallet into an AEVANTA trailer at dusk", hint: "Freight service — cargo / containers, ≥ 1600px" },
  homeExpress: { src: "/assets/aevanta/images/trucks/home-express.jpg", alt: "AEVANTA courier handing a parcel to a customer at her front door, branded van behind", hint: "Express service — courier / van, ≥ 1200px" },
  homeInternational: { src: "/assets/aevanta/images/aircraft/home-international.jpg", alt: "AEVANTA ground crew guiding an AEVANTA air-cargo container into a freighter", hint: "International — air cargo, ≥ 1200px" },
  homeBusiness: { src: "/assets/aevanta/images/warehouse/home-business.jpg", alt: "AEVANTA operations manager reviewing a dashboard with a business client in the warehouse", hint: "Business service — warehouse, ≥ 1200px" },
  homeBusinessBand: { src: "/assets/aevanta/images/team/home-business-band.jpg", alt: "Three AEVANTA staff walking along the loading docks with a tablet, scanner and a trolley of AEVANTA parcels", hint: "Business band — AEVANTA dock team, 16:9 wide; keep the left side calm for text" },
  homeWhy: { src: "/assets/aevanta/images/freight/home-why.jpg", alt: "AEVANTA container ship loaded with branded containers crossing open ocean at golden hour", hint: "Why AEVANTA — AEVANTA container ship at sea, 4:3 landscape" },

  express: { src: "/assets/aevanta/images/services/express.jpg", alt: "Courier moving parcels from a delivery van", hint: "Express page hero" },
  international: { src: "/assets/aevanta/images/services/international.jpg", alt: "Aircraft taking off at dusk", hint: "International page hero" },
  freight: { src: "/assets/aevanta/images/services/freight.jpg", alt: "Gantry cranes loading a container ship at night", hint: "Freight page hero" },
  business: { src: "/assets/aevanta/images/services/business.jpg", alt: "Warehouse racking stacked with palletised cartons", hint: "Business page hero" },
  shipping: { src: "/assets/aevanta/images/services/shipping.jpg", alt: "Sealing a cardboard parcel with packing tape", hint: "Ship a Package page hero" },
  about: { src: "/assets/aevanta/images/services/about.jpg", alt: "Truck approaching on a highway at dusk", hint: "About page hero" },
  services: { src: "/assets/aevanta/images/services/services.jpg", alt: "Aerial view of container stacks at a cargo terminal", hint: "Services overview hero" },
} as const;

export type MediaKey = keyof typeof media;

const available = new Set<string>(manifest.files);

export function hasMedia(key: MediaKey) {
  return available.has(media[key].src);
}
