import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { services } from "@/content/services";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/services", ...services.map((s) => `/services/${s.slug}`), "/shipping", "/tracking", "/network", "/about", "/contact", "/help"];
  return paths.map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "monthly",
    priority: path === "" ? 1 : path.startsWith("/services") || path === "/tracking" ? 0.8 : 0.6,
  }));
}
