// File: app/api/awards/search/route.ts (Next.js 13+ App Router)
// ------------------------------------------------------------------
// Backend for the award-search UI. Now supports searchKind parameter:
//  - "awards" → Seats.aero Partner API (Phase D)
//  - "cash" → Amadeus (Phase A)
//  - fallback → Demo data

import { NextRequest, NextResponse } from "next/server";

export type CabinCode = "Any" | "Y" | "W" | "J" | "F";
export type SearchKind = "awards" | "cash";

export interface SearchQuery {
  from: string;
  to: string;
  departDate: string;
  pax: number;
  cabin: CabinCode;
  programs: string[];
  nonstopOnly: boolean;
  limit?: number;
  kind?: SearchKind;
}

export interface AwardResult {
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

const SEATS_API_KEY = process.env.SEATS_AERO_API_KEY || "";
const AMADEUS_KEY = process.env.AMADEUS_API_KEY || "";
const AMADEUS_SECRET = process.env.AMADEUS_API_SECRET || "";

function isoDate(d: Date) { return d.toISOString(); }

function generateDemoData(q: SearchQuery): AwardResult[] {
  const baseDate = new Date(q.departDate || new Date());
  const cabins: Array<"Y" | "W" | "J" | "F"> = q.cabin === "Any" ? ["Y","W","J","F"] : [q.cabin as any];
  const rand = (min: number, max: number) => Math.floor(Math.random()*(max-min+1))+min;
  const out: AwardResult[] = [];
  for (let i=0;i<12;i++){
    const d = new Date(baseDate); d.setDate(d.getDate()+rand(0,18));
    const cabin = cabins[rand(0,cabins.length-1)];
    const segs = q.nonstopOnly ? 1 : rand(1,2);
    const airline = ["Qatar","BA","United","Lufthansa","Iberia","Finnair"][rand(0,5)];
    const program = q.programs[0] || (q.kind === "cash" ? "Cash Fare (Demo)" : "Award Demo");
    out.push({
      id: `${i}-${d.getTime()}`,
      program,
      airline,
      from: q.from,
      to: q.to,
      date: isoDate(d),
      cabin,
      points: q.kind === "cash" ? 0 : rand(20,120)*1000,
      cash: q.kind === "cash" ? rand(400,2400) : rand(5,320),
      seats: rand(1,4),
      nonstop: segs === 1,
      segments: segs,
      updatedAt: isoDate(new Date()),
    });
  }
  return out;
}

async function fetchAmadeus(q: SearchQuery): Promise<AwardResult[]> {
  if (!AMADEUS_KEY || !AMADEUS_SECRET) throw new Error("Amadeus API credentials missing");
  const tokenRes = await fetch("https://test.api.amadeus.com/v1/security/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: AMADEUS_KEY,
      client_secret: AMADEUS_SECRET,
    }),
  });
  const tokenData = await tokenRes.json();
  const token = tokenData.access_token;
  const url = `https://test.api.amadeus.com/v2/shopping/flight-offers?originLocationCode=${q.from}&destinationLocationCode=${q.to}&departureDate=${q.departDate}&adults=${q.pax}&nonStop=${q.nonstopOnly}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Amadeus error ${res.status}`);
  const data = await res.json();
  return (data.data || []).map((offer: any, i: number) => {
    const segs = offer.itineraries?.[0]?.segments?.length || 1;
    const airline = offer.itineraries?.[0]?.segments?.[0]?.carrierCode || "Unknown";
    return {
      id: offer.id || String(i),
      program: "Cash Fare (Amadeus)",
      airline,
      from: q.from,
      to: q.to,
      date: q.departDate,
      cabin: "Y",
      points: 0,
      cash: Number(offer.price?.total || 0),
      seats: Number(offer.numberOfBookableSeats || 1),
      nonstop: segs === 1,
      segments: segs,
      updatedAt: isoDate(new Date()),
    };
  });
}

async function fetchSeatsAeroCached(q: SearchQuery): Promise<AwardResult[]> {
  if (!SEATS_API_KEY) throw new Error("SEATS_AERO_API_KEY missing");
  const params = new URLSearchParams();
  params.set("from", q.from);
  params.set("to", q.to);
  params.set("date", q.departDate);
  if (q.pax) params.set("pax", String(q.pax));
  if (q.cabin && q.cabin !== "Any") params.set("cabin", q.cabin);
  if (q.nonstopOnly) params.set("nonstopOnly", "true");
  if (q.limit) params.set("limit", String(q.limit));
  if (q.programs?.length) params.set("programs", q.programs.join(","));
  const url = `https://seats.aero/partnerapi/search?${params.toString()}`;
  const res = await fetch(url, { headers: { "Partner-Authorization": SEATS_API_KEY } });
  if (!res.ok) throw new Error(`Seats.aero error ${res.status}`);
  const payload = await res.json();
  const rows: any[] = payload?.results || [];
  return rows.map((r: any, i: number) => ({
    id: String(r.id ?? i),
    program: String(r.program ?? "Award Program"),
    airline: String(r.airline ?? "Unknown"),
    from: q.from,
    to: q.to,
    date: q.departDate,
    cabin: "J",
    points: Number(r.points ?? 0),
    cash: Number(r.cash ?? 0),
    seats: Number(r.seats ?? 1),
    nonstop: Boolean(r.nonstop ?? true),
    segments: Number(r.segments ?? 1),
    updatedAt: isoDate(new Date()),
  }));
}

export async function POST(req: NextRequest) {
  try {
    const q = (await req.json()) as SearchQuery;
    const normalized: SearchQuery = {
      from: (q.from || "SEA").toUpperCase().slice(0,3),
      to: (q.to || "CPT").toUpperCase().slice(0,3),
      departDate: q.departDate || new Date().toISOString().slice(0,10),
      pax: Math.min(Math.max(q.pax || 1, 1), 9),
      cabin: (q.cabin || "J") as CabinCode,
      programs: Array.isArray(q.programs) ? q.programs : [],
      nonstopOnly: !!q.nonstopOnly,
      limit: q.limit ?? 50,
      kind: (q as any).kind || "awards",
    };

    let results: AwardResult[] = [];
    if (normalized.kind === "cash" && AMADEUS_KEY && AMADEUS_SECRET) {
      results = await fetchAmadeus(normalized);
    } else if (normalized.kind === "awards" && SEATS_API_KEY) {
      results = await fetchSeatsAeroCached(normalized);
    } else {
      results = generateDemoData(normalized);
    }

    return NextResponse.json({ results }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Internal error" }, { status: 500 });
  }
}
