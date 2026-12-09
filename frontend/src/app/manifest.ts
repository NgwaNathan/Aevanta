import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AEVANTA Logistics",
    short_name: "AEVANTA",
    description: "Courier, international shipping and freight — track your shipment online.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0B0C",
    theme_color: "#0B0B0C",
    icons: [
      { src: "/assets/aevanta/icons/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/aevanta/icons/app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
