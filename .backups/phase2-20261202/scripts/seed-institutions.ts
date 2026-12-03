import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { count, eq } from "drizzle-orm";
import { createPool, db } from "../src/db/index.ts";
import { institutions } from "../src/db/schema.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, "..", "data", "algerian-institutions.json");

interface CompiledInstitution {
  slug: string;
  supabaseId: string | null;
  nameAr: string;
  nameFr: string;
  shortName: string;
  institutionType: string;
  historicalType: string;
  wilayaCode: string;
  wilayaAr: string;
  wilayaFr: string;
  region: string;
  isSouth: boolean;
  cityAr: string;
  cityFr: string;
  officialWebsite: string | null;
  logoPath: string | null;
  coverPath: string | null;
  galleryPaths: string[];
  descriptionAr: string;
  descriptionFr: string;
  faculties: Array<{ nameAr: string; nameFr: string; specialties?: string[] }>;
  academicLevels: string[];
  establishedYear: number | null;
  isFeatured: boolean;
  isVerified: boolean;
  officialSource: string;
}

export async function seedInstitutions(records?: CompiledInstitution[]) {
  const list: CompiledInstitution[] =
    records || JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

  let insertedOrUpdated = 0;
  for (const row of list) {
    await db
      .insert(institutions)
      .values({
        slug: row.slug,
        supabaseId: row.supabaseId || null,
        nameAr: row.nameAr,
        nameFr: row.nameFr,
        shortName: row.shortName || "",
        institutionType: row.institutionType,
        historicalType: row.historicalType || "",
        wilayaCode: row.wilayaCode,
        wilayaAr: row.wilayaAr,
        wilayaFr: row.wilayaFr,
        region: row.region,
        isSouth: Boolean(row.isSouth),
        cityAr: row.cityAr || row.wilayaAr,
        cityFr: row.cityFr || row.wilayaFr,
        officialWebsite: row.officialWebsite || null,
        logoPath: row.logoPath || null,
        coverPath: row.coverPath || null,
        galleryPaths: Array.isArray(row.galleryPaths) ? row.galleryPaths : [],
        descriptionAr: row.descriptionAr || "",
        descriptionFr: row.descriptionFr || "",
        faculties: Array.isArray(row.faculties) ? row.faculties : [],
        academicLevels: Array.isArray(row.academicLevels)
          ? row.academicLevels
          : ["l1", "l2", "l3", "m1", "m2", "phd"],
        establishedYear: row.establishedYear || null,
        isFeatured: Boolean(row.isFeatured),
        isVerified: row.isVerified !== false,
        officialSource: row.officialSource || "MESRS Official National Network",
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: institutions.slug,
        set: {
          supabaseId: row.supabaseId || null,
          nameAr: row.nameAr,
          nameFr: row.nameFr,
          shortName: row.shortName || "",
          institutionType: row.institutionType,
          historicalType: row.historicalType || "",
          wilayaCode: row.wilayaCode,
          wilayaAr: row.wilayaAr,
          wilayaFr: row.wilayaFr,
          region: row.region,
          isSouth: Boolean(row.isSouth),
          cityAr: row.cityAr || row.wilayaAr,
          cityFr: row.cityFr || row.wilayaFr,
          officialWebsite: row.officialWebsite || null,
          logoPath: row.logoPath || null,
          coverPath: row.coverPath || null,
          galleryPaths: Array.isArray(row.galleryPaths) ? row.galleryPaths : [],
          descriptionAr: row.descriptionAr || "",
          descriptionFr: row.descriptionFr || "",
          faculties: Array.isArray(row.faculties) ? row.faculties : [],
          academicLevels: Array.isArray(row.academicLevels)
            ? row.academicLevels
            : ["l1", "l2", "l3", "m1", "m2", "phd"],
          establishedYear: row.establishedYear || null,
          isFeatured: Boolean(row.isFeatured),
          isVerified: row.isVerified !== false,
          officialSource: row.officialSource || "MESRS Official National Network",
          updatedAt: new Date(),
        },
      });
    insertedOrUpdated++;
  }

  const [{ total }] = await db.select({ total: count() }).from(institutions);
  const byType = await db
    .select({ type: institutions.institutionType, count: count() })
    .from(institutions)
    .groupBy(institutions.institutionType);

  return { processed: insertedOrUpdated, totalInDb: Number(total), byType };
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  (async () => {
    try {
      const result = await seedInstitutions();
      console.log("Seeded Cloud SQL institutions:", JSON.stringify(result, null, 2));
      const sample = await db
        .select({ slug: institutions.slug, nameAr: institutions.nameAr, supabaseId: institutions.supabaseId })
        .from(institutions)
        .where(eq(institutions.slug, "univ-alger-1"))
        .limit(1);
      console.log("Sample check:", sample[0]);
    } finally {
      await createPool().end();
    }
  })();
}
