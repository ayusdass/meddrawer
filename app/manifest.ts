import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

/** Lets phones install the site like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND,
    short_name: BRAND,
    description: "Photograph a medicine strip and read what it is for in plain words.",
    start_url: "/",
    display: "standalone",
    background_color: "#f9a9ba",
    theme_color: "#f9a9ba",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
