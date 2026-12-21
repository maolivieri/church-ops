import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Church Ops",
    short_name: "Church Ops",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [{ src: "/brand/icon.png", sizes: "1024x1024", type: "image/png" }],
  };
}
