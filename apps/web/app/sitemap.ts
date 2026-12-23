import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/rules", "/quality", "/help", "/status", "/changelog", "/privacy", "/terms"].map((p) => ({
    url: `https://owed-eta.vercel.app${p}`,
  }));
}
