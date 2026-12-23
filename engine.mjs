export const crops = {
  Tomato: [18, 36, 24, [20, 21, 19, 16, 17, 19, 18]],
  Onion: [23, 42, 30, [19, 20, 21, 20, 22, 24, 23]],
  Potato: [14, 29, 19, [16, 15, 14, 13, 15, 14, 14]],
};
export const fruits = [
  "Apple",
  "Banana",
  "Grapes",
  "Mango",
  "Orange",
  "Strawberry",
  "Watermelon",
  "Pineapple",
  "Kiwi",
  "Pear",
];
const additions = {
  Carrot: 26,
  Broccoli: 62,
  Cucumber: 19,
  Capsicum: 41,
  Garlic: 125,
  Corn: 23,
  Mushroom: 92,
  Cabbage: 17,
  Pumpkin: 15,
  Spinach: 21,
  Chilli: 45,
  Apple: 85,
  Banana: 30,
  Grapes: 61,
  Mango: 72,
  Orange: 48,
  Strawberry: 145,
  Watermelon: 14,
  Pineapple: 39,
  Kiwi: 160,
  Pear: 75,
};
Object.entries(additions).forEach(([crop, m], i) => {
  crops[crop] = [
    m,
    Math.round(m * 1.6) + 8,
    Math.round(m * 1.22) + 2,
    [m - 3 + (i % 6), m + 2, m - 1, m + 3 - (i % 5), m + 1, m - 2, m],
  ];
});
function expand(data) {
  if (data.catalog === 2) return data;
  const listings = [...data.listings];
  Object.keys(additions).forEach((crop, i) => {
    const { farm, name } = listings.find((p) => p.id === i % 6);
    listings.push({
      id: listings.length,
      crop,
      farm,
      name,
      grade: ["A", "Organic", "B"][i % 3],
      price: crops[crop][2],
      stock: 55 + ((i * 41) % 220),
      date: day(-i % 3),
    });
  });
  return { ...data, listings, catalog: 2 };
}
export const farms = {
  Muradnagar: [28.768, 77.493],
  Loni: [28.735, 77.31],
  "Raj Nagar Extension": [28.701, 77.414],
  Dasna: [28.68, 77.52],
};
export const areas = {
  Indirapuram: [28.641, 77.369],
  Vaishali: [28.648, 77.34],
  "Noida Sec-62": [28.624, 77.36],
};
export const day = (offset = 0) => {
  const d = new Date(Date.now() + offset * 86400000 + 19800000);
  return d.toISOString().slice(0, 10);
};
export function seed() {
  const listings = [
    "Tomato",
    "Onion",
    "Potato",
    "Tomato",
    "Onion",
    "Potato",
  ].map((crop, id) => ({
    id,
    crop,
    name: [
      "Hindon Valley FPO",
      "Suresh Kumar",
      "Hindon Valley FPO",
      "Kisan Jyoti FPO",
      "Neha Singh",
      "Suresh Kumar",
    ][id],
    farm: Object.keys(farms)[[2, 1, 2, 0, 3, 1][id]],
    grade: ["A", "Organic", "B", "Organic", "A", "A"][id],
    price: crops[crop][2] + (id >= 3 ? 2 : 0),
    stock: [320, 185, 450, 210, 340, 280][id],
    date: day(-id % 3),
  }));
  const orders = Array.from({ length: 36 }, (_, i) =>
    order(
      listings,
      { [i % 6]: [4, 6, 3, 8, 5, 20, 10][i % 7] },
      Object.keys(areas)[i % 3],
      false,
      i,
      day(-Math.floor(i / 6)),
      "Delivered " + Math.floor(i / 6) + "-" + (i % 3),
    ),
  );
  return expand({ listings, orders });
}
export const rate = (p, bulk) => p.price - (bulk ? 1 : 0);
export function order(
  listings,
  cart,
  area,
  bulk,
  id,
  date = day(),
  route = null,
) {
  const items = listings
    .filter((p) => cart[p.id])
    .map((p) => ({ ...p, qty: cart[p.id], price: rate(p, bulk) }));
  const [lat, lon] = areas[area];
  const angle = id * 2.4;
  return {
    items,
    area,
    id,
    date,
    route,
    bulk,
    point: [lat + 0.009 * Math.cos(angle), lon + 0.012 * Math.sin(angle)],
  };
}
export function totals(orders) {
  let extra = 0,
    saved = 0,
    revenue = 0;
  for (const { items } of orders)
    for (const { crop, price, qty, baseline } of items) {
      const [mandi, retail] = crops[crop];
      extra += (price - (baseline ?? mandi)) * qty;
      saved += (retail - price - 3) * qty;
      revenue += price * qty;
    }
  return { extra, saved, revenue };
}
const distance = ([a, b], [x, y]) => Math.hypot((x - a) * 111, (y - b) * 97.5);
function path(points, start) {
  const left = points.slice(),
    line = start ? [start] : [];
  let km = 0;
  while (left.length) {
    const last = line.at(-1);
    if (last) left.sort((a, b) => distance(last, a) - distance(last, b));
    const next = left.shift();
    if (last) km += distance(last, next);
    line.push(next);
  }
  return { km, line };
}
export function plan(orders) {
  const pickups = [
    ...new Set(orders.flatMap((o) => o.items.map((p) => p.farm))),
  ].map((f) => farms[f]);
  const drops = orders.map((o) => o.point);
  const best = pickups
    .map((start) => {
      const a = path(
        pickups.filter((p) => p !== start),
        start,
      );
      const b = path(drops, a.line.at(-1));
      return { km: a.km + b.km, line: a.line.concat(b.line.slice(1)) };
    })
    .sort((a, b) => a.km - b.km)[0];
  const solo = orders.reduce(
    (sum, o) =>
      sum + path([...new Set(o.items.map((p) => farms[p.farm]))], o.point).km,
    0,
  );
  return {
    ...best,
    saved: solo - best.km,
    split: (best.km * 12) / orders.length,
  };
}
