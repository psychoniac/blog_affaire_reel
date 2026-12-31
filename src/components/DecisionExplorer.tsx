import { useState } from "react";

type DecisionItem = {
    id: string;
    jurisdiction: string;
    decisionDate: string;
    title: string;
};

export function DecisionExplorer() {
    const [query, setQuery] = useState("");
    const [items, setItems] = useState<DecisionItem[]>([]);
    const [loading, setLoading] = useState(false);

    async function handleSearch(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch(`/api/decisions?q=${encodeURIComponent(query)}`);
            const data = await res.json();
            setItems(data.results ?? []);
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="space-y-4">
            <form onSubmit={handleSearch} className="flex gap-2">
                <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Mot-clé juridique ou infraction..."
                    className="border px-3 py-2 rounded w-full"
                />
                <button type="submit" className="px-4 py-2 rounded bg-slate-900 text-white">
                    {loading ? "Recherche..." : "Filtrer"}
                </button>
            </form>
            <ul className="space-y-2">
                {items.map((item) => (
                    <li key={item.id} className="border p-3 rounded">
                        <div className="text-xs text-slate-500">
                            {item.jurisdiction} · {item.decisionDate}
                        </div>
                        <div className="font-medium">{item.title}</div>
                    </li>
                ))}
            </ul>
        </section>
    );
}