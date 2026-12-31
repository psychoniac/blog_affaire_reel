import { useState } from "react";
import type { NatinfEntry, NormalizedDecision } from "../lib/legal/types";

type JurisdictionCode = "" | "cc" | "ca" | "tj" | "tcom";

interface DecisionsApiResponse {
    total: number;
    page: number;
    pageSize: number;
    disclaimer: string;
    results: NormalizedDecision[];
}

const JURISDICTION_OPTIONS: { value: JurisdictionCode; label: string }[] = [
    { value: "", label: "Toutes les juridictions" },
    { value: "cc", label: "Cour de cassation (cc)" },
    { value: "ca", label: "Cours d'appel (ca)" },
    { value: "tj", label: "Tribunaux judiciaires (tj)" },
    { value: "tcom", label: "Tribunaux de commerce (tcom)" },
];

const NATINF_BADGE_STYLES: Record<NatinfEntry["nature"], string> = {
    crime: "border-rose-500/50 bg-rose-950/40 text-rose-200",
    delit: "border-amber-500/50 bg-amber-950/40 text-amber-200",
    contravention: "border-sky-500/50 bg-sky-950/40 text-sky-200",
    inconnue: "border-slate-600 bg-slate-800 text-slate-300",
};

const NATINF_NATURE_LABELS: Record<NatinfEntry["nature"], string> = {
    crime: "Crime",
    delit: "Délit",
    contravention: "Contravention",
    inconnue: "Qualification à préciser",
};

function formatDecisionDate(rawDate: string): string {
    if (!rawDate) return "Date non renseignée";
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return rawDate;
    return parsed.toLocaleDateString("fr-FR", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export function DecisionExplorer() {
    const [query, setQuery] = useState("");
    const [jurisdiction, setJurisdiction] = useState<JurisdictionCode>("");
    const [page, setPage] = useState(0);

    const [data, setData] = useState<DecisionsApiResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasSearched, setHasSearched] = useState(false);

    async function fetchDecisions(targetPage: number, targetJurisdiction: JurisdictionCode) {
        const trimmed = query.trim();
        if (trimmed.length < 2) {
            setError("Saisis au moins 2 caractères pour lancer une recherche.");
            return;
        }

        setLoading(true);
        setError(null);
        setHasSearched(true);

        try {
            const params = new URLSearchParams({
                q: trimmed,
                page: String(targetPage),
            });
            if (targetJurisdiction) {
                params.set("jurisdiction", targetJurisdiction);
            }

            const res = await fetch(`/api/decisions?${params.toString()}`);
            const payload = (await res.json()) as DecisionsApiResponse & { error?: string };

            if (!res.ok) {
                throw new Error(payload.error ?? `Erreur HTTP ${res.status}`);
            }

            setData(payload);
            setPage(targetPage);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Impossible de récupérer les décisions pour le moment."
            );
            setData(null);
        } finally {
            setLoading(false);
        }
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        void fetchDecisions(0, jurisdiction);
    }

    function handleJurisdictionChange(e: React.ChangeEvent<HTMLSelectElement>) {
        const nextJurisdiction = e.target.value as JurisdictionCode;
        setJurisdiction(nextJurisdiction);
        if (hasSearched && query.trim().length >= 2) {
            void fetchDecisions(0, nextJurisdiction);
        }
    }

    const totalPages = data
        ? Math.max(1, Math.ceil(data.total / Math.max(1, data.pageSize)))
        : 1;

    return (
        <section className="space-y-6" aria-label="Explorateur de décisions de justice">
            {/* Formulaire de recherche */}
            <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
            >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                        <label
                            htmlFor="decision-query"
                            className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400"
                        >
                            Mots-clés juridiques ou infraction
                        </label>
                        <input
                            id="decision-query"
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Ex. : vol avec violence, escroquerie, arme par destination..."
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                        />
                    </div>

                    <div className="sm:col-span-3">
                        <label
                            htmlFor="decision-jurisdiction"
                            className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-400"
                        >
                            Juridiction
                        </label>
                        <select
                            id="decision-jurisdiction"
                            value={jurisdiction}
                            onChange={handleJurisdictionChange}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                        >
                            {JURISDICTION_OPTIONS.map((opt) => (
                                <option key={opt.value || "all"} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-end sm:col-span-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? "Chargement..." : "Rechercher"}
                        </button>
                    </div>
                </div>
            </form>

            {/* Message d'erreur */}
            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-rose-500/50 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
                >
                    {error}
                </div>
            )}

            {/* Avertissement méthodologique retourné par l'API */}
            {data && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 text-xs text-slate-400">
                        <span>
                            <strong className="text-slate-100">{data.total.toLocaleString("fr-FR")}</strong>{" "}
                            {data.total > 1 ? "décisions trouvées" : "décision trouvée"}
                            {data.total > 0 && ` · Page ${page + 1} sur ${totalPages}`}
                        </span>
                        <span className="max-w-xl text-right text-[11px] text-slate-500">
                            {data.disclaimer}
                        </span>
                    </div>

                    {/* État vide */}
                    {data.results.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
                            Aucune décision ne correspond à cette requête pour la juridiction sélectionnée.
                        </div>
                    ) : (
                        <ul className="space-y-4">
                            {data.results.map((item) => (
                                <li
                                    key={item.id}
                                    className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 transition hover:border-slate-700"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono uppercase text-slate-200">
                                                {item.jurisdiction}
                                            </span>
                                            {item.chamber && <span>{item.chamber}</span>}
                                            <span>·</span>
                                            <time dateTime={item.decisionDate}>
                                                {formatDecisionDate(item.decisionDate)}
                                            </time>
                                            {item.number && (
                                                <>
                                                    <span>·</span>
                                                    <span className="font-mono text-slate-300">N° {item.number}</span>
                                                </>
                                            )}
                                        </div>

                                        <a
                                            href={item.sourceUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs font-medium text-sky-400 hover:text-sky-300 hover:underline"
                                        >
                                            Source Judilibre ↗
                                        </a>
                                    </div>

                                    {item.ecli && (
                                        <p className="mt-1 font-mono text-[11px] text-slate-500">
                                            {item.ecli}
                                        </p>
                                    )}

                                    {item.summary && (
                                        <p className="mt-3 text-sm leading-relaxed text-slate-300">
                                            {item.summary}
                                        </p>
                                    )}

                                    {/* Badges NATINF */}
                                    {item.natinfMatches.length > 0 && (
                                        <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-3">
                                            <p className="m-0 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                                                Correspondances NATINF détectées
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {item.natinfMatches.map((natinf) => (
                                                    <div
                                                        key={natinf.code}
                                                        title={
                                                            natinf.articleDefinition
                                                                ? `Déf. : ${natinf.articleDefinition}`
                                                                : natinf.libelle
                                                        }
                                                        className={`rounded-md border px-2.5 py-1 text-xs ${NATINF_BADGE_STYLES[natinf.nature]}`}
                                                    >
                                                        <span className="font-mono font-bold">
                                                            NATINF {natinf.code}
                                                        </span>
                                                        <span className="mx-1.5 opacity-60">·</span>
                                                        <span className="font-semibold">
                                                            {NATINF_NATURE_LABELS[natinf.nature]}
                                                        </span>
                                                        <span className="ml-1.5 text-[11px] opacity-90">
                                                            — {natinf.libelle}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Thèmes Judilibre */}
                                    {item.themes.length > 0 && (
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {item.themes.map((theme) => (
                                                <span
                                                    key={theme}
                                                    className="rounded-full bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-400"
                                                >
                                                    {theme}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <nav
                            aria-label="Pagination des décisions"
                            className="flex items-center justify-between border-t border-slate-800 pt-4"
                        >
                            <button
                                type="button"
                                disabled={loading || page === 0}
                                onClick={() => void fetchDecisions(page - 1, jurisdiction)}
                                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                ← Page précédente
                            </button>

                            <span className="font-mono text-xs text-slate-400">
                                {page + 1} / {totalPages}
                            </span>

                            <button
                                type="button"
                                disabled={loading || page + 1 >= totalPages}
                                onClick={() => void fetchDecisions(page + 1, jurisdiction)}
                                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                Page suivante →
                            </button>
                        </nav>
                    )}
                </div>
            )}
        </section>
    );
}