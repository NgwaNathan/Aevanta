import type { LucideIcon } from "lucide-react";
import {
  BookOpenCheck,
  Boxes,
  Building2,
  CircleHelp,
  Container,
  FileText,
  Globe2,
  Handshake,
  ListChecks,
  MapPin,
  PackageOpen,
  PackageSearch,
  Plane,
  Ban,
  Receipt,
  ShoppingCart,
  Truck,
  Zap,
} from "lucide-react";

export type NavLink = {
  label: string;
  href: string;
  description?: string;
  icon?: LucideIcon;
};

export type NavGroup = {
  label: string;
  /** Short intro shown in the mega-menu feature column. */
  intro: string;
  href: string;
  items: NavLink[];
};

export const shippingMenu: NavGroup = {
  label: "Shipping",
  intro: "Everything you need to send a parcel or cargo with AEVANTA.",
  href: "/shipping",
  items: [
    { label: "Ship a Package", href: "/shipping", icon: PackageOpen, description: "How to send a parcel with AEVANTA, step by step." },
    { label: "International Shipping", href: "/services/international", icon: Globe2, description: "Cross-border parcels with customs support." },
    { label: "Freight Shipping", href: "/services/freight", icon: Container, description: "Commercial cargo and heavy shipments." },
    { label: "Request Rates", href: "/shipping#rates", icon: Receipt, description: "Tell us the route and size — we reply with a price." },
    { label: "Shipping Guidelines", href: "/shipping#guidelines", icon: BookOpenCheck, description: "Packing, labelling and documents." },
    { label: "Prohibited Items", href: "/shipping#prohibited-items", icon: Ban, description: "What we cannot carry." },
  ],
};

export const trackingMenu: NavGroup = {
  label: "Tracking",
  intro: "Follow your shipment with your AEVANTA tracking number. No account needed.",
  href: "/tracking",
  items: [
    { label: "Track a Shipment", href: "/tracking", icon: PackageSearch, description: "Enter a tracking number for live status." },
    { label: "Tracking Help", href: "/help#tracking", icon: CircleHelp, description: "Can't find your number or no updates?" },
    { label: "Shipment Status Guide", href: "/tracking#status-guide", icon: ListChecks, description: "What each tracking status means." },
  ],
};

export const servicesMenu: NavGroup = {
  label: "Services",
  intro: "Four divisions, one standard of operation.",
  href: "/services",
  items: [
    { label: "AEVANTA Express", href: "/services/express", icon: Zap, description: "Courier and parcel delivery." },
    { label: "AEVANTA International", href: "/services/international", icon: Plane, description: "Cross-border parcel shipping." },
    { label: "AEVANTA Freight", href: "/services/freight", icon: Truck, description: "Commercial cargo and freight transport." },
    { label: "AEVANTA Business", href: "/services/business", icon: Building2, description: "Logistics for businesses and ecommerce." },
  ],
};

export const businessMenu: NavGroup = {
  label: "Business",
  intro: "Shipping support designed around how your business operates.",
  href: "/services/business",
  items: [
    { label: "Business Shipping", href: "/services/business", icon: Building2, description: "Regular shipping for companies of any size." },
    { label: "Ecommerce Logistics", href: "/services/business#ecommerce", icon: ShoppingCart, description: "Order delivery for online sellers." },
    { label: "Bulk Cargo", href: "/services/freight#bulk-cargo", icon: Boxes, description: "Palletised and high-volume shipments." },
    { label: "Partnership Enquiries", href: "/contact?topic=partnership", icon: Handshake, description: "Work with AEVANTA." },
  ],
};

export const megaMenus: NavGroup[] = [shippingMenu, trackingMenu, servicesMenu, businessMenu];

export const primaryLinks: NavLink[] = [
  { label: "Network", href: "/network" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const utilityLinks: NavLink[] = [
  { label: "Find a Location", href: "/network#locations", icon: MapPin },
  { label: "Support", href: "/help", icon: CircleHelp },
  { label: "Track a Package", href: "/tracking", icon: PackageSearch },
];

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Home", href: "/" },
      { label: "Services", href: "/services" },
      { label: "Network", href: "/network" },
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Shipping",
    links: [
      { label: "Ship a Package", href: "/shipping" },
      { label: "International Shipping", href: "/services/international" },
      { label: "Freight Shipping", href: "/services/freight" },
      { label: "Shipping Guidelines", href: "/shipping#guidelines" },
    ],
  },
  {
    title: "Customer Support",
    links: [
      { label: "Track Shipment", href: "/tracking" },
      { label: "Request Rates", href: "/shipping#rates" },
      { label: "Help Center", href: "/help" },
      { label: "Prohibited Items", href: "/shipping#prohibited-items" },
    ],
  },
];

export const legalLinks: NavLink[] = [
  { label: "Privacy Policy", href: "/legal/privacy", icon: FileText },
  { label: "Terms of Service", href: "/legal/terms", icon: FileText },
  { label: "Cookie Policy", href: "/legal/cookies", icon: FileText },
];
