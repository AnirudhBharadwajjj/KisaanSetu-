export const source =
  "https://www.commoditymarketlive.com/mandi-price-district/uttar-pradesh/ghaziabad";
export function parse(html, now = Date.now()) {
  const rates = {};
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = Array.from(
      row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),
      (m) => m[1].replace(/<[^>]*>|&#8377;|₹|,/g, "").trim(),
    );
    if (cells.length !== 7) continue;
    const [name, value, , , , , date] = cells;
    const price = Number(value),
      age = now - Date.parse(date + "T00:00:00+05:30");
    if (price > 0 && price < 10000 && age >= 0 && age < 7 * 86400000)
      rates[name === "Green Chilli" ? "Chilli" : name] = { price, date };
  }
  return rates;
}
