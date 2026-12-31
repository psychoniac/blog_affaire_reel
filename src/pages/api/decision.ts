import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ url }) => {
  const q = url.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return new Response(JSON.stringify({ results: [] }), { status: 200 });
  }

  // Remplacer par l'appel authentifié vers l'endpoint Judilibre configuré en env
  // + normalisation des métadonnées et gestion des quotas/HTTP 429.
  return new Response(
    JSON.stringify({
      query: q,
      disclaimer: "Données issues de sources ouvertes pseudonymisées ; hors appréciation de criminalité globale.",
      results: [],
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
};