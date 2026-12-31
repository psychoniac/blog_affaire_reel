import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const articles = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/articles" }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(160),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    
    // Qualification juridique et statut procédural
    statutProcedural: z.enum([
      "etude_statistique",
      "condamnation_definitive",
      "appel_ou_pourvoi_en_cours",
      "analyse_jurisprudentielle",
      "decrytage_fait_divers"
    ]),
    perimetreTemporel: z.string(), // ex: "2018-2025" ou "Audiences du 1er trimestre 2026"
    juridictionsConcernees: z.array(z.string()), // ex: ["Cour de cassation", "Tribunaux judiciaires"]
    
    // Codes NATINF éventuels pour la qualification pénale exacte
    codesNatinf: z.array(z.string()).optional(),
    
    // Traçabilité des sources (obligatoire : au moins 1 source)
    sources: z.array(
      z.object({
        titre: z.string(),
        organisme: z.string(), // ex: "SSMSI", "Cour de cassation (Judilibre)", "INSEE"
        url: z.string().url(),
        identifiantDocument: z.string().optional(), // ex: N° de pourvoi ECLI
        dateConsultation: z.coerce.date(),
      })
    ).min(1),
    
    // Rigueur éditoriale : obliger l'auteur à lister les angles morts
    limitesMethodologiques: z.array(z.string()).min(1),
    tags: z.array(z.string()).default([]),
    brouillon: z.boolean().default(false),
  }),
});

export const collections = { articles };