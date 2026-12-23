import { source, parse } from "./market.mjs";
import { seed, crops } from "./engine.mjs";
async function markets(db) {
  const cache = await db
    .prepare("SELECT * FROM market_cache WHERE district='Ghaziabad'")
    .first();
  const now = Date.now();
  if (cache && now - cache.checked < 900000)
    return { rates: JSON.parse(cache.rates), checked: cache.checked };
  try {
    const response = await fetch(source, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw Error("Mandi HTTP " + response.status);
    const rates = parse(await response.text());
    if (!Object.keys(rates).length) throw Error("No recent district rates");
    await db
      .prepare("INSERT OR REPLACE INTO market_cache VALUES ('Ghaziabad',?,?)")
      .bind(now, JSON.stringify(rates))
      .run();
    return { rates, checked: now };
  } catch (e) {
    console.warn("Price refresh failed", e.message);
    return {
      stale: true,
      rates:
        cache && now - cache.checked < 86400000 ? JSON.parse(cache.rates) : {},
      checked: cache?.checked,
    };
  }
}
export async function api(req, db) {
  const url = new URL(req.url);
  const owner = req.headers.get("oai-authenticated-user-id");
  const json = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!owner) return json({ error: "Sign in required" }, 401);
  if (url.pathname === "/api/markets" && req.method === "GET")
    return json(await markets(db));
  if (url.pathname !== "/api/demo") return json({}, 404);
  if (req.method === "GET") {
    const row = await db
      .prepare("SELECT version,payload FROM demo_state WHERE owner=?")
      .bind(owner)
      .first();
    return json({
      email: req.headers.get("oai-authenticated-user-email"),
      version: row?.version ?? 0,
      data: row ? JSON.parse(row.payload) : seed(),
    });
  }
  if (
    req.method !== "PUT" ||
    req.headers.get("origin") !== url.origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return json({}, 403);
  const body = await req.text();
  if (body.length > 1000000) return json({}, 413);
  const { version, data } = JSON.parse(body);
  if (
    !Number.isSafeInteger(version) ||
    !Array.isArray(data?.orders) ||
    !Array.isArray(data.listings) ||
    !data.listings.every(
      (p) =>
        Object.hasOwn(crops, p.crop) &&
        Number.isSafeInteger(p.stock) &&
        p.stock >= 0 &&
        Number.isFinite(p.price),
    ) ||
    !data.orders.every(
      (o) =>
        Array.isArray(o.items) &&
        o.items.every(
          (p) =>
            Object.hasOwn(crops, p.crop) &&
            Number.isSafeInteger(p.qty) &&
            p.qty > 0,
        ),
    )
  )
    return json({}, 400);
  const payload = JSON.stringify(data);
  const result =
    version === 0
      ? await db
          .prepare("INSERT OR IGNORE INTO demo_state VALUES (?,1,?)")
          .bind(owner, payload)
          .run()
      : await db
          .prepare(
            "UPDATE demo_state SET payload=?,version=version+1 WHERE owner=? AND version=?",
          )
          .bind(payload, owner, version)
          .run();
  return result.meta.changes === 1
    ? json({ version: version + 1 })
    : json({}, 409);
}
