// api/followers.js
export default async function handler(req, res) {
  const u = String(req.query.u || "").replace(/^@/, "").trim();
  const type = String(req.query.type || "tt").trim(); // tt vagy ig
  if (!u) return res.status(400).json({ error: "missing user" });

  try {
    let url = "";
    let headers = {};
    // Kulcsok: RAPIDAPI_KEY_TT, RAPIDAPI_KEY_IG vagy általános RAPIDAPI_KEY
    const KEY_TT = process.env.RAPIDAPI_KEY_TT || process.env.RAPIDAPI_KEY;
    const KEY_IG = process.env.RAPIDAPI_KEY_IG || process.env.RAPIDAPI_KEY;

    if (type === "tt") {
      // TikTok: tiktok-scraper7
      url = `https://tiktok-scraper7.p.rapidapi.com/user/info?unique_id=${encodeURIComponent(u)}`;
      headers = {
        "X-RapidAPI-Key": KEY_TT,
        "X-RapidAPI-Host": "tiktok-scraper7.p.rapidapi.com",
      };
    } else {
      // Instagram: instagram-scraper-api2
      url = `https://instagram-scraper-api2.p.rapidapi.com/v1/info?username=${encodeURIComponent(u)}`;
      headers = {
        "X-RapidAPI-Key": KEY_IG,
        "X-RapidAPI-Host": "instagram-scraper-api2.p.rapidapi.com",
      };
    }

    const r = await fetch(url, { headers, next: { revalidate: 60 } });
    if (!r.ok) {
      return res.status(502).json({ error: "upstream_" + r.status });
    }
    const j = await r.json();

    // Robusztus kinyerés több kulcsról
    const n =
      pickNum(j.followers) ??
      pickNum(j.followerCount) ??
      pickNum(j.data?.followers) ??
      pickNum(j.data?.followerCount) ??
      pickNum(j.data?.stats?.followerCount) ??
      pickNum(j.user?.stats?.followerCount) ??
      pickNum(j.stats?.followerCount) ??
      pickNum(j.edge_followed_by?.count) ??
      null;

    if (typeof n !== "number" || !Number.isFinite(n)) {
      return res.status(502).json({ error: "parse_failed", raw: j });
    }

    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
    return res.status(200).json({ followers: n });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
}

function pickNum(x) {
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string") {
    const n = parseInt(x.replace(/[^\d]/g, ""), 10);
    if (Number.isFinite(n)) return n;
  }
  return null;
}
