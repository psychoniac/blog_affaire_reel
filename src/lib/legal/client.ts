// src/lib/legal/client.ts
import { getPisteAccessToken } from "./pisteAuth";
import { getCached, setCached } from "./cache";
import type {
  JudilibreSearchParams,
  JudilibreSearchResponseRaw,
  NatinfEntry,
  NormalizedDecision,
} from "./types";

const JUDILIBRE_TTL_MS = 6 * 60 * 60 * 1000; // 6 heures
const NATINF_TTL_MS = 24 * 60 * 60 * 1000;   // 24 heures (nomenclature peu mobile)

function getEnv(key: string, fallback = ""): string {
  return import.meta.env[key] ?? process.env[key] ?? fallback;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries = 2
): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url, init);
    if (res.ok) return res;

    // Retry uniquement sur limitation de débit (429) ou erreur serveur (5xx)
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      const delayMs = 400 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
      continue;
    }
    throw new Error(`Erreur HTTP ${res.status} sur ${url}`);
  }
  throw new Error(`Échec après ${retries} tentatives sur ${url}`);
}

/**
 * Extrait d'éventuels numéros NATINF mentionnés dans un résumé ou texte
 * (ex: "NATINF 1234" ou "code natinf : 28901").
 */
function extractNatinfCodes(text: string): string[] {
  const matches = text.matchAll(/NATINF\s*[:#-]?\s*(\d{3,6})/gi);
  return [...new Set([...matches].map((m) => m[1]))];
}

export async function fetchNatinfByCode(code: string): Promise<NatinfEntry | null> {
  const cacheKey = `natinfo:${code}`;
  const cached = getCached<NatinfEntry>(cacheKey);
  if (cached) return cached;

    

  const base = getEnv("NATINFO_API_BASE");
  if (!base) return null;

  const token = await getPisteAccessToken();
  const apiKey = getEnv("NATINFO_API_KEY");

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
  if (apiKey) headers["KeyId"] = apiKey;

  try {
    const res = await fetchWithRetry(`${base.replace(/\/$/, "")}/${code}`, {
      headers,
    });
    const raw = (await res.json()) as Record<string, unknown>;

    const entry: NatinfEntry = {
      code: String(raw.code ?? raw.num_natinf ?? code),
      libelle: String(raw.libelle ?? raw.qualification ?? "Libellé non renseigné"),
      nature: normalizeNature(String(raw.nature ?? raw.type_infraction ?? "")),
      articleDefinition: raw.article_definition ? String(raw.article_definition) : undefined,
      articleRepression: raw.article_repression ? String(raw.article_repression) : undefined,
      dateDebut: raw.date_debut ? String(raw.date_debut) : undefined,
      dateFin: raw.date_fin ? String(raw.date_fin) : undefined,
    };
await setCached(cacheKey, entry, NATINF_TTL_MS);
    return entry;
  } catch {
    return null;
  }
}

function normalizeNature(raw: string): NatinfEntry["nature"] {
  const lower = raw.toLowerCase();
  if (lower.includes("crime")) return "crime";
  if (lower.includes("delit") || lower.includes("délit")) return "delit";
  if (lower.includes("contravention")) return "contravention";
  return "inconnue";
}

export async function searchJudilibreWithNatinf(
  params: JudilibreSearchParams
): Promise<{
  total: number;
  page: number;
  pageSize: number;
  disclaimer: string;
  results: NormalizedDecision[];
}> {
  const cacheKey = `judilibre:${JSON.stringify(params)}`;
  
  const cached = await getCached<typeof payload>(cacheKey);
if (cached) return cached;
  
  
  const base = getEnv("JUDILIBRE_API_BASE", "https://api.piste.gouv.fr/cassation/judilibre/v1.0");
  const token = await getPisteAccessToken();

  const searchUrl = new URL(`${base.replace(/\/$/, "")}/search`);
  if (params.query) searchUrl.searchParams.set("query", params.query);
  if (params.dateStart) searchUrl.searchParams.set("date_start", params.dateStart);
  if (params.dateEnd) searchUrl.searchParams.set("date_end", params.dateEnd);
  searchUrl.searchParams.set("page", String(params.page ?? 0));
  searchUrl.searchParams.set("page_size", String(params.pageSize ?? 10));

  for (const j of params.jurisdiction ?? []) {
    searchUrl.searchParams.append("jurisdiction", j);
  }
  for (const c of params.chamber ?? []) {
    searchUrl.searchParams.append("chamber", c);
  }

  const res = await fetchWithRetry(searchUrl.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  const raw = (await res.json()) as JudilibreSearchResponseRaw;

  const results: NormalizedDecision[] = await Promise.all(
    (raw.results ?? []).map(async (item) => {
      const summary = item.summary ?? item.text?.slice(0, 320) ?? "";
      const codes = extractNatinfCodes(`${summary} ${(item.themes ?? []).join(" ")}`);
      const natinfMatches = (
        await Promise.all(codes.map((code) => fetchNatinfByCode(code)))
      ).filter((entry): entry is NatinfEntry => entry !== null);

      return {
        id: item.id,
        ecli: item.ecli,
        jurisdiction: item.jurisdiction ?? "inconnue",
        chamber: item.chamber,
        decisionDate: item.decision_date ?? "",
        number: item.number,
        summary,
        themes: item.themes ?? [],
        natinfMatches,
        sourceUrl: `https://www.courdecassation.fr/decision/${encodeURIComponent(item.id)}`,
      };
    })
  );

  const payload = {
    total: raw.total ?? results.length,
    page: raw.page ?? 0,
    pageSize: raw.page_size ?? results.length,
    disclaimer:
      "Décisions issues de l'open data pseudonymisé (Judilibre). Ne constitue pas une mesure exhaustive de la criminalité globale.",
    results,
  };
await setCached(cacheKey, payload, JUDILIBRE_TTL_MS);
  
  return payload;
}