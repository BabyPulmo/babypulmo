import type { MetadataRoute } from "next";

const SITE = "https://babypulmo.com";
const PAGES = ["", "/how-it-works", "/technology", "/impact", "/investment", "/future", "/demo", "/docs"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({
    url: `${SITE}${p}`,
    changeFrequency: "monthly",
    priority: p === "" ? 1 : 0.7
  }));
}
