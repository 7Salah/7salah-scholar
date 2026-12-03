import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "algerian-institutions.json");
const OUT_PATH = path.join(__dirname, "..", "supabase-universities-seed.sql");

const esc = (v) => (v == null ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);
const jsonLit = (v) => `'${JSON.stringify(v ?? []).replace(/'/g, "''")}'::jsonb`;

const rows = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));

const lines = [
  "-- 7SALAH Scholar — Official Algerian Higher Education Institutions Seed (Supabase)",
  `-- Total official MESRS institutions: ${rows.length}`,
  "-- Preserves all 49 existing Supabase UUIDs by updating them in-place on id, and upserts remaining institutions by slug.",
  "",
  "BEGIN;",
  ""
];

for (const r of rows) {
  const storageLogo = r.logoPath ? `institution-media/${r.slug}/${path.basename(r.logoPath)}` : null;
  const storageCover = r.coverPath ? `institution-media/${r.slug}/${path.basename(r.coverPath)}` : null;
  const storageGallery = (r.galleryPaths || []).map((p) => `institution-media/${r.slug}/${path.basename(p)}`);

  const valuesSql = [
    r.supabaseId ? esc(r.supabaseId) + "::uuid" : "gen_random_uuid()",
    esc(r.slug),
    esc(r.institutionType),
    esc(r.institutionType),
    esc(r.historicalType || ""),
    esc(r.nameAr),
    esc(r.nameAr),
    esc(r.nameFr),
    esc(r.shortName || ""),
    esc(r.wilayaCode),
    esc(r.wilayaAr),
    esc(r.wilayaFr),
    esc(r.region),
    r.isSouth ? "true" : "false",
    esc(r.cityAr || r.wilayaAr),
    esc(r.cityAr || r.wilayaAr),
    esc(r.cityFr || r.wilayaFr),
    esc(r.officialWebsite),
    esc(r.officialWebsite),
    esc(storageLogo),
    esc(storageCover),
    jsonLit(storageGallery),
    esc(r.descriptionAr),
    esc(r.descriptionAr),
    esc(r.descriptionFr),
    jsonLit(r.faculties || []),
    jsonLit(r.academicLevels || ["l1", "l2", "l3", "m1", "m2", "phd"]),
    r.establishedYear != null ? String(r.establishedYear) : "NULL",
    r.isFeatured ? "true" : "false",
    r.isVerified !== false ? "true" : "false",
    esc(r.officialSource || "MESRS Official National Network"),
    "now()"
  ].join(", ");

  const conflictTarget = r.supabaseId ? "(id)" : "(slug) WHERE slug IS NOT NULL";

  lines.push(`INSERT INTO public.institutions (
  id, slug, kind, institution_type, historical_type,
  name, name_ar, name_fr, short_name,
  wilaya_code, wilaya_ar, wilaya_fr, region, is_south,
  city, city_ar, city_fr, website, official_website,
  logo_path, cover_path, gallery_paths,
  about, description_ar, description_fr,
  faculties, academic_levels, established_year,
  is_featured, verified, official_source, updated_at
) VALUES (${valuesSql})
ON CONFLICT ${conflictTarget} DO UPDATE SET
  slug = EXCLUDED.slug,
  kind = EXCLUDED.kind,
  institution_type = EXCLUDED.institution_type,
  historical_type = EXCLUDED.historical_type,
  name = EXCLUDED.name,
  name_ar = EXCLUDED.name_ar,
  name_fr = EXCLUDED.name_fr,
  short_name = EXCLUDED.short_name,
  wilaya_code = EXCLUDED.wilaya_code,
  wilaya_ar = EXCLUDED.wilaya_ar,
  wilaya_fr = EXCLUDED.wilaya_fr,
  region = EXCLUDED.region,
  is_south = EXCLUDED.is_south,
  city = EXCLUDED.city,
  city_ar = EXCLUDED.city_ar,
  city_fr = EXCLUDED.city_fr,
  website = EXCLUDED.website,
  official_website = EXCLUDED.official_website,
  logo_path = COALESCE(EXCLUDED.logo_path, public.institutions.logo_path),
  cover_path = COALESCE(EXCLUDED.cover_path, public.institutions.cover_path),
  gallery_paths = CASE WHEN jsonb_array_length(EXCLUDED.gallery_paths) > 0 THEN EXCLUDED.gallery_paths ELSE public.institutions.gallery_paths END,
  about = EXCLUDED.about,
  description_ar = EXCLUDED.description_ar,
  description_fr = EXCLUDED.description_fr,
  faculties = EXCLUDED.faculties,
  academic_levels = EXCLUDED.academic_levels,
  established_year = EXCLUDED.established_year,
  is_featured = EXCLUDED.is_featured,
  verified = EXCLUDED.verified,
  official_source = EXCLUDED.official_source,
  updated_at = now();`);
  lines.push("");
}

lines.push("COMMIT;");
lines.push("");
lines.push("NOTIFY pgrst, 'reload schema';");

fs.writeFileSync(OUT_PATH, lines.join("\n"), "utf8");
console.log("Generated", OUT_PATH, "with", rows.length, "institutions.");
