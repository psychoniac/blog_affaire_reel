// src/lib/legal/types.ts

export type JurisdictionCode = "cc" | "ca" | "tj" | "tcom";

export type NatinfNature = "contravention" | "delit" | "crime" | "inconnue";

export interface JudilibreSearchParams {
  query?: string;
  jurisdiction?: JurisdictionCode[];
  chamber?: string[];
  dateStart?: string; // YYYY-MM-DD
  dateEnd?: string;   // YYYY-MM-DD
  page?: number;
  pageSize?: number;  // généralement limité à 50 sur Judilibre
}

export interface JudilibreDecisionRaw {
  id: string;
  source?: string;
  ecli?: string;
  jurisdiction?: string;
  chamber?: string;
  decision_date?: string;
  number?: string;
  summary?: string;
  text?: string;
  themes?: string[];
  highlights?: Record<string, string[]>;
}

export interface JudilibreSearchResponseRaw {
  results: JudilibreDecisionRaw[];
  total: number;
  page: number;
  page_size: number;
}

export interface NatinfEntry {
  code: string;
  libelle: string;
  nature: NatinfNature;
  articleDefinition?: string;
  articleRepression?: string;
  dateDebut?: string;
  dateFin?: string;
}

export interface NormalizedDecision {
  id: string;
  ecli?: string;
  jurisdiction: string;
  chamber?: string;
  decisionDate: string;
  number?: string;
  summary: string;
  themes: string[];
  natinfMatches: NatinfEntry[];
  sourceUrl: string;
}

export interface DecisionsApiResponse {
  total: number;
  page: number;
  pageSize: number;
  disclaimer: string;
  results: NormalizedDecision[];
}