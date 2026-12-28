// BBO ONLINE AI News: RSS -> OpenAI Responses API -> corroboration gate -> Supabase
// Secrets are configured in Supabase Edge Function settings, never in browser files.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Article = { id: string; title: string; summary: string; url: string; domain: string; published: string };
const FEEDS = [
  { name: "BBC বাংলা", url: "https://feeds.bbci.co.uk/bengali/rss.xml" },
  { name: "Prothom Alo", url: "https://www.prothomalo.com/feed/" },
  { name: "Bangla Tribune", url: "https://www.banglatribune.com/feed/" },
];

function decodeXml(s: string) {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
function tag(block: string, name: string) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"));
  return m ? decodeXml(m[1]) : "";
}
function domainOf(url: string) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }
function parseFeed(xml: string, source: string): Article[] {
  const blocks = [...xml.matchAll(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi)].map(x => x[0]);
  return blocks.slice(0, 25).map((b, i) => {
    const title = tag(b, "title");
    let url = tag(b, "link");
    if (!url) { const m = b.match(/<link[^>]+href=["']([^"']+)["']/i); url = m?.[1] || ""; }
    const summary = tag(b, "description") || tag(b, "summary") || tag(b, "content:encoded");
    const published = tag(b, "pubDate") || tag(b, "published") || tag(b, "updated");
    const domain = domainOf(url) || source;
    return { id: `${source}-${i}`, title: title.slice(0, 300), summary: summary.slice(0, 900), url, domain, published };
  }).filter(a => a.title && a.url && /^https?:/.test(a.url));
}
function outputText(data: any): string {
  if (typeof data.output_text === "string") return data.output_text;
  return (data.output || []).flatMap((x: any) => x.content || []).filter((x: any) => x.type === "output_text").map((x: any) => x.text).join("\n");
}
async function hashKey(value: string) {
  const bytes = new TextEncoder().encode(value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  const cronSecret = Deno.env.get("BBO_CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret)
    return new Response("Unauthorized", { status: 401, headers: corsHeaders });

  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!openAiKey || !supabaseUrl || !serviceKey)
    return Response.json({ error: "Missing Edge Function secrets" }, { status: 500, headers: corsHeaders });

  try {
    const articles: Article[] = [];
    const feedResults = await Promise.allSettled(FEEDS.map(async feed => {
      const r = await fetch(feed.url, { headers: { "User-Agent": "BBO-ONLINE-NewsBot/1.0", "Accept": "application/rss+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(`${feed.name}: HTTP ${r.status}`);
      return parseFeed(await r.text(), domainOf(feed.url));
    }));
    for (const r of feedResults) if (r.status === "fulfilled") articles.push(...r.value);
    const unique = [...new Map(articles.map(a => [a.url, a])).values()].slice(0, 45);
    if (!unique.length) return Response.json({ ok: true, message: "No RSS articles fetched", feeds: feedResults.map(x => x.status) }, { headers: corsHeaders });

    const prompt = `তুমি BBO ONLINE-এর দায়িত্বশীল বাংলা নিউজ-ডেস্ক সহকারী। নিচের RSS তথ্যের বাইরে কোনো তথ্য যোগ করবে না।
প্রতিটি খবরের শিরোনাম সর্বোচ্চ ৯০ অক্ষরের স্বাভাবিক, নিরপেক্ষ বাংলা হেডলাইন করো। এক খবরের একাধিক উৎস থাকলে একই story group-এ রাখো। একই ঘটনা নয় এমন খবর একত্র করবে না। রাজনৈতিক/দুর্ঘটনা/মৃত্যু/অভিযোগের মতো সংবেদনশীল দাবিতে অতিরঞ্জন করবে না।
শুধু JSON দাও: {"stories":[{"headline":"...","article_ids":["..."],"confidence":0.0,"category":"বাংলাদেশ|আন্তর্জাতিক|খেলা|বিনোদন|অর্থনীতি|অন্যান্য"}]}
confidence মানে উৎসগুলোর শিরোনাম/সারাংশ সত্যিই একই ঘটনার সঙ্গে মেলে—নিশ্চিত না হলে 0.5-এর নিচে দাও।
RSS articles:\n${JSON.stringify(unique.map(a => ({ id: a.id, title: a.title, summary: a.summary, url: a.url, domain: a.domain })))}`;

    const aiRes = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") || "gpt-6.3-astra", instructions: "Return valid JSON only. Do not invent facts or sources.", input: prompt, max_output_tokens: 2500 }),
      signal: AbortSignal.timeout(45000),
    });
    if (!aiRes.ok) throw new Error(`OpenAI API error ${aiRes.status}: ${(await aiRes.text()).slice(0, 500)}`);
    const ai = await aiRes.json();
    const raw = outputText(ai).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(raw);
    const byId = new Map(unique.map(a => [a.id, a]));
    const db = createClient(supabaseUrl, serviceKey);
    let inserted = 0, pending = 0, skipped = 0;

    for (const story of (parsed.stories || []).slice(0, 30)) {
      const headline = String(story.headline || "").trim().slice(0, 180);
      const ids = Array.isArray(story.article_ids) ? story.article_ids : [];
      const sources = ids.map((id: string) => byId.get(id)).filter(Boolean) as Article[];
      const domains = [...new Set(sources.map(a => a.domain))];
      if (!headline || !sources.length) { skipped++; continue; }
      const confidence = Math.max(0, Math.min(1, Number(story.confidence) || 0));
      const verified = domains.length >= 2 && confidence >= 0.85;
      const storyKey = await hashKey(headline);
      const { error } = await db.from("headlines").upsert({
        text: headline,
        sort: 0,
        status: verified ? "published" : "pending",
        is_ai: true,
        story_key: storyKey,
        source_urls: sources.map(a => ({ title: a.title, url: a.url, domain: a.domain, published: a.published })),
        confidence,
        category: String(story.category || "অন্যান্য").slice(0, 40),
        created_at: new Date().toISOString(),
      }, { onConflict: "story_key", ignoreDuplicates: true });
      if (error) throw error;
      if (verified) inserted++; else pending++;
    }
    return Response.json({ ok: true, fetched: unique.length, publishedNew: inserted, pendingReview: pending, skipped }, { headers: corsHeaders });
  } catch (e) {
    console.error("BBO AI News error", e);
    return Response.json({ error: String(e?.message || e) }, { status: 500, headers: corsHeaders });
  }
});
