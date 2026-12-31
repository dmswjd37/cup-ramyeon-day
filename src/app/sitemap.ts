import type { MetadataRoute } from "next";
import { allPaths } from "@/lib/pages/catalog";
import { data } from "@/lib/pages/data";
import { siteUrl } from "@/lib/pages/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return allPaths(data).map((path) => ({ url: `${siteUrl()}${path === "/" ? "" : path}`, lastModified: data.collectedAt }));
}
