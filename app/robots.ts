import type { MetadataRoute } from "next";

const SITE = "https://babypulmo.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/chw/"] },
    sitemap: `${SITE}/sitemap.xml`
  };
}
