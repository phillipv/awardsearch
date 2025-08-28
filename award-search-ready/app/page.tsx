"use client";
import React, { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Plane, Loader2 } from "lucide-react";

type CabinCode = "Any" | "Y" | "W" | "J" | "F";
type SearchKind = "awards" | "cash";

interface Result {
  id: string;
  program: string;
  airline: string;
  from: string;
  to: string;
  date: string;
  cabin: "Y" | "W" | "J" | "F";
  points: number;
  cash: number;
  seats: number;
  nonstop: boolean;
  segments: number;
  updatedAt: string;
}

interface Query {
  from: string;
  to: string;
  departDate: string;
  pax: number;
  cabin: CabinCode;
  programs: string[];
  nonstopOnly: boolean;
}

const DEFAULT_QUERY: Query = {
  from: "SEA",
  to: "CPT",
  departDate: new Date().toISOString().slice(0,10),
  pax: 2,
  cabin: "J",
  programs: ["United MileagePlus","British Airways Avios","Air Canada Aeroplan"],
  nonstopOnly: false,
};

const PROGRAMS = [
  "United MileagePlus","American AAdvantage","British Airways Avios",
  "Iberia Plus","Finnair Plus","Qatar Privilege Club",
  "Air Canada Aeroplan","Avianca LifeMiles","Virgin Atlantic Flying Club"
];

function cabinLabel(c: Result["cabin"]) {
  return { Y: "Economy", W: "Premium", J: "Business", F: "First" }[c];
}
function currency(n: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

export default function Page() {
  const [mode, setMode] = useState<"demo" | "api">("demo");
  const [kind, setKind] = useState<SearchKind>("awards");
  const [q, setQ] = useState<Query>(DEFAULT_QUERY);
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<{ field: keyof Result; dir: "asc" | "desc" }>({ field: "points", dir: "asc" });

  async function run() {
    setLoading(true); setError(null);
    try {
      const res = await fetch("/api/awards/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind, ...q,
          cabin: q.cabin === "Any" ? undefined : q.cabin,
          limit: kind === "cash" ? 50 : 200,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setResults(data.results || []);
    } catch (e: any) {
      setError(e?.message || "Search failed");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { run(); }, []);

  const sorted = useMemo(() => {
    const out = [...results];
    out.sort((a,b) => {
      const f = sort.field;
      const av = (a as any)[f], bv = (b as any)[f];
      if (typeof av === "number" && typeof bv === "number") return sort.dir === "asc" ? av - bv : bv - av;
      return String(av).localeCompare(String(bv)) * (sort.dir === "asc" ? 1 : -1);
    });
    return out;
  }, [results, sort]);

  const isCash = kind === "cash" && mode === "api";

  return (
    <main className="mx-auto max-w-6xl p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Award & Fare Search</h1>
          <p className="text-sm text-gray-600">Seats.aero (awards) + Amadeus (cash) via one endpoint</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>Demo data</span>
          <label className="inline-flex items-center cursor-pointer">
            <input type="checkbox" className="sr-only peer" checked={mode === "api"} onChange={e => setMode(e.target.checked ? "api" : "demo")} />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:bg-blue-600 relative transition"></div>
          </label>
          <span>API mode</span>
        </div>
      </div>

      {/* Search card */}
      <div className="bg-white rounded-2xl shadow p-4 md:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-2">
            <label className="text-sm font-medium">From</label>
            <input value={q.from} onChange={e => setQ({...q, from: e.target.value.toUpperCase().slice(0,3)})} className="mt-1 w-full border rounded-lg px-3 py-2" placeholder="SEA" />
          </div>
          <div className="md:col-span-2">
            <label className="text-sm font-medium">To</label>
            <input value={q.to} onChange={e => setQ({...q, to: e.target.value.toUpperCase().slice(0,3)})} className="mt-1 w-full border rounded-lg px-3 py-2" placeholder="CPT" />
          </div>
          <div className="md:col-span-3">
            <label className="text-sm font-medium">Departure</label>
            <input type="date" value={q.departDate} onChange={e => setQ({...q, departDate: e.target.value})} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </div>
          <div className="md:col-span-2">
            <label className="text-sm font-medium">Passengers</label>
            <input type="number" min={1} max={9} value={q.pax} onChange={e => setQ({...q, pax: Math.max(1, Math.min(9, parseInt(e.target.value || '1')))})} className="mt-1 w-full border rounded-lg px-3 py-2" />
          </div>
          <div className="md:col-span-3">
            <label className="text-sm font-medium">Cabin</label>
            <select value={q.cabin} onChange={e => setQ({...q, cabin: e.target.value as CabinCode})} className="mt-1 w-full border rounded-lg px-3 py-2">
              <option value="Any">Any</option>
              <option value="Y">Economy</option>
              <option value="W">Premium</option>
              <option value="J">Business</option>
              <option value="F">First</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="text-sm font-medium">Search type</label>
            <select value={kind} onChange={e => setKind(e.target.value as SearchKind)} className="mt-1 w-full border rounded-lg px-3 py-2">
              <option value="awards">Awards (points)</option>
              <option value="cash">Cash fares</option>
            </select>
          </div>
          <div className="md:col-span-9">
            <label className="text-sm font-medium">Programs</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {PROGRAMS.map(p => (
                <label key={p} className="inline-flex items-center gap-2 text-sm border rounded-full px-3 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={q.programs.includes(p)}
                    onChange={() => {
                      const on = q.programs.includes(p);
                      setQ({...q, programs: on ? q.programs.filter(x=>x!==p) : [...q.programs, p]});
                    }}
                  />
                  <span>{p}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="md:col-span-3 flex items-end gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={q.nonstopOnly} onChange={e => setQ({...q, nonstopOnly: e.target.checked})} />
              Nonstop only
            </label>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-3">
          <button onClick={() => setQ(DEFAULT_QUERY)} className="border rounded-lg px-4 py-2">Reset</button>
          <button onClick={run} className="bg-blue-600 text-white rounded-lg px-4 py-2 inline-flex items-center gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Search
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="mt-6 bg-white rounded-2xl shadow">
        <div className="p-4 border-b flex items-center justify-between">
          <div>
            <div className="text-base font-medium">{results.length} results</div>
            <div className="text-sm text-gray-600">{kind === "cash" ? "Showing cash fares" : "Showing award space"}</div>
          </div>
          <div className="flex items-center gap-2">
            <select
              className="border rounded-lg px-3 py-2 text-sm"
              value={`${sort.field}:${sort.dir}`}
              onChange={e => {
                const [field, dir] = e.target.value.split(":");
                setSort({ field: field as any, dir: dir as any });
              }}
            >
              {([["points","asc"],["points","desc"],["cash","asc"],["cash","desc"],["seats","desc"],["date","asc"],["date","desc"]] as const)
                .map(([f,d]) => <option key={`${f}:${d}`} value={`${f}:${d}`}>{f} · {d}</option>)}
            </select>
          </div>
        </div>
        <div className="px-4 py-2 text-xs uppercase tracking-wide text-gray-500 grid grid-cols-12 gap-3">
          <div className="col-span-3">Route</div>
          <div className="col-span-2">Airline / Date</div>
          <div className="col-span-2">Program / Cabin</div>
          <div className="col-span-2">{kind === "cash" ? "Price (total)" : "Points / Taxes"}</div>
          <div className="col-span-1 text-center">Seats</div>
          <div className="col-span-2 text-right">Actions</div>
        </div>
        <div className="divide-y">
          {loading ? (
            <div className="p-6 text-sm text-gray-600">Loading…</div>
          ) : error ? (
            <div className="p-6 text-sm text-red-600">{error}</div>
          ) : results.length === 0 ? (
            <div className="p-6 text-sm text-gray-600">No results yet. Try adjusting your search.</div>
          ) : (
            results.map((r) => (
              <div key={r.id} className="grid grid-cols-12 items-center gap-3 py-3 px-4 hover:bg-gray-50">
                <div className="col-span-3 flex items-center gap-2">
                  <Plane className="h-4 w-4" />
                  <div className="font-medium">{r.from} → {r.to}</div>
                </div>
                <div className="col-span-2">
                  <div className="text-sm text-gray-600">{r.airline}</div>
                  <div className="text-xs">{format(new Date(r.date), "EEE, MMM d")}</div>
                </div>
                <div className="col-span-2">
                  <span className="mr-2 inline-block text-xs bg-gray-100 px-2 py-1 rounded">{r.program}</span>
                  <span className="inline-block text-xs bg-blue-100 px-2 py-1 rounded">{cabinLabel(r.cabin)}</span>
                </div>
                <div className="col-span-2">
                  {kind === "cash" ? (
                    <div className="font-semibold">{currency(r.cash)}</div>
                  ) : (
                    <div>
                      <div className="font-semibold">{r.points.toLocaleString()} mi</div>
                      <div className="text-xs text-gray-600">{currency(r.cash)} taxes</div>
                    </div>
                  )}
                </div>
                <div className="col-span-1 text-center">
                  <span className="inline-block text-xs bg-gray-100 px-2 py-1 rounded">{r.seats} seat{r.seats>1?"s":""}</span>
                </div>
                <div className="col-span-2 text-right">
                  <button className="text-sm border rounded px-3 py-1">Hold/Book</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
