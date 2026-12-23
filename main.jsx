import Auth from "./Auth.jsx";
import { supabase } from "./supabase.js";
import React, {
  useState,
  useContext,
  createContext,
  useEffect,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Sprout,
  House,
  Tractor,
  Store,
  Route,
  ChartNoAxesCombined,
  RotateCcw,
  Users,
  Truck,
  IndianRupee,
  ArrowRight,
  ShoppingBasket,
  X,
  MapPin,
  ArrowLeft,
  Leaf,
  Search,
  Scale,
} from "lucide-react";
import {
  seed,
  fruits,
  crops,
  areas,
  farms,
  rate,
  order,
  totals,
  day,
  plan,
} from "./engine.mjs";
import "@fontsource-variable/dm-sans";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/dm-serif-display/latin-400-italic.css";
import "./style.css";
const MapView = lazy(() => import("./MapView"));
const Analytics = lazy(() => import("./Analytics"));
const State = createContext();
const links = ["/", "/farmer", "/marketplace", "/aggregation", "/admin"];
const labels = ["Home", "Farmer", "Marketplace", "Aggregation", "Analytics"];
const icons = [House, Tractor, Store, Route, ChartNoAxesCombined];
export const rs = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

import { source } from "./market.mjs";
async function apiFetch(url, options = {}) {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) throw error;

  if (!session) {
    throw new Error("Please sign in again.");
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  const contentType =
    response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `API returned HTML instead of JSON: ${url}`
    );
  }

  return response;
}
function Session() {
  const [user, setUser] = useState(undefined);
  const [session, start] = useState(null);
  const [failure, fail] = useState("");

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        setUser(currentSession?.user?.id ?? null);

        if (!currentSession) {
          start(null);
          fail("");
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    let active = true;

    start(null);
    fail("");

    async function load() {
      try {
        const response = await apiFetch("/api/demo");
        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Database unavailable"
          );
        }

        if (active) start(result);
      } catch (error) {
        if (active) fail(error.message);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [user]);

  if (user === undefined) {
    return (
      <main className="wrap">
        Checking authentication…
      </main>
    );
  }

  if (!user) return <Auth />;

  if (failure) {
    return (
      <main className="wrap">
        <h1>KisaanSetu</h1>
        <p>{failure}</p>

        <button onClick={() => location.reload()}>
          Retry
        </button>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="wrap">
        Opening your farm stand…
      </main>
    );
  }

  return <App key={user} session={session} />;
}
function Quote({ crop }) {
  const { feed } = useContext(State);
  const q = feed?.rates[crop];
  return (
    <p>
      {!feed ? (
        "Checking mandi prices…"
      ) : q ? (
        <a href={source} target="_blank" rel="noreferrer">
          {feed.stale ? "Cached · " : ""}Ghaziabad district · {q.date} ·{" "}
          {rs(q.price)}/kg · Commodity Market Live ↗
        </a>
      ) : (
        "Demo mandi rate · No recent quote"
      )}{" "}
      · Retail estimate
    </p>
  );
}
function App({ session }) {
  const [data, update] = useState(session.data);
  const [version, bump] = useState(session.version);
  const [sync, status] = useState("");
  const [feed, refresh] = useState(null);
  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/markets");
        if (!response.ok) throw Error("Market feed unavailable");
        refresh(await response.json());
      } catch (e) {
        console.warn(e);
        refresh({ rates: {}, stale: true });
      }
    }
    load();
    const timer = setInterval(load, 900000);
    return () => clearInterval(timer);
  }, []);
  async function set(next) {
    status("Saving…");
    try {
      const response = await apiFetch("/api/demo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: next, version }),
      });
      if (!response.ok)
        throw Error(
          response.status === 409
            ? "Updated in another tab. Reload to continue."
            : "Save failed. Reload to check your changes.",
        );
      bump((await response.json()).version);
      update(next);
      status("");
    } catch (e) {
      N("");
      status(e.message);
    }
  }
  const [page, P] = useState(() =>
    Math.max(0, links.indexOf(location.pathname)),
  );
  const [revision, reset] = useState(0);
  const [notice, N] = useState("");

  useEffect(() => {
    const back = () => P(Math.max(0, links.indexOf(location.pathname)));
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const [category, filter] = useState("Vegetables");
  function go(i) {
    history.pushState({}, "", links[i]);
    P(i);
    N("");
    window.scrollTo(0, 0);
  }
  function buy(carts, area, bulk = false) {
    const orders = carts.map((cart, i) =>
      order(data.listings, cart, area, bulk, data.orders.length + i),
    );
    for (const o of orders)
      for (const p of o.items)
        p.baseline = feed?.rates[p.crop]?.price ?? crops[p.crop][0];
    const listings = data.listings.map((p) => ({
      ...p,
      stock: p.stock - carts.reduce((n, c) => n + (c[p.id] || 0), 0),
    }));
    if (listings.some((p) => p.stock < 0)) {
      N("Insufficient stock. Reduce quantity or reset demo.");
      return false;
    }
    set({ listings, orders: data.orders.concat(orders) });
    return true;
  }
  const Page = [Home, Farmer, Shop, Routes, Analytics][page];
  return (
    <State.Provider
      value={{ ...data, feed, set, go, buy, N, category, filter }}
    >
      {sync && (
        <aside className="sync" role="status">
          {sync}
          {sync !== "Saving…" && (
            <button onClick={() => location.reload()}>Reload</button>
          )}
        </aside>
      )}
      <div className="account">
        <div className="wrap between">
          <span>{session.email}</span>

<button
  type="button"
  onClick={async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      window.alert(error.message);
    }
  }}
>
  Sign out
</button>
          <a href={source} target="_blank" rel="noreferrer">
            {!feed
              ? "Checking mandi rates…"
              : feed.stale
                ? "Feed unavailable · Cached or demo rates"
                : Object.keys(crops).filter((x) => feed.rates[x]).length +
                  " updated mandi rates · Ghaziabad ↗"}
          </a>
        </div>
      </div>
      <header>
        <div className="wrap bar">
          <button className="logo" onClick={() => go(0)}>
            <i>
              <Sprout />
            </i>
            Kisaan<span>Setu</span>
          </button>
          <nav>
            {labels.map((name, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={name}
                  className={page === i ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </nav>
          <button
            className="reset"
            onClick={() => {
              set(seed());
              filter("Vegetables");
              reset(revision + 1);
              N("Demo reset");
            }}
          >
            <RotateCcw /> Reset Demo
          </button>
          <select
            aria-label="Switch role"
            value={page}
            onChange={(e) => go(+e.target.value)}
          >
            {["Guest", "Farmer", "Buyer", "Logistics", "Admin"].map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </div>
      </header>
      <main className={page === 0 ? "wrap landing" : "wrap"}>
        <Suspense fallback="Loading…">
          <Page key={revision} {...data} />
        </Suspense>
      </main>
      {notice && (
        <div className="toast" role="status">
          {notice}
          {notice === "Order placed" && (
            <button onClick={() => go(3)}>
              View aggregation map <ArrowRight />
            </button>
          )}
          <button aria-label="Dismiss" onClick={() => N("")}>
            <X />
          </button>
        </div>
      )}
    </State.Provider>
  );
}
export function Stats({ rows }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {rows.map(([label, value, Icon], i) => (
        <article key={label} className={"stat tone" + i}>
          <i>
            <Icon />
          </i>
          <div>
            {label}
            <strong>{value}</strong>
          </div>
        </article>
      ))}
    </div>
  );
}
function Categories({ choose }) {
  const { category } = useContext(State);
  return (
    <div className="categories">
      {["Vegetables", "Fruits"].map((x) => (
        <button key={x} aria-pressed={category === x} onClick={() => choose(x)}>
          {x}
        </button>
      ))}
    </div>
  );
}
const slides = [
  [
    "market",
    "Fresh from farms.",
    "Fair for everyone.",
    "Shop vegetables",
    "Vegetables",
  ],
  ["orchard", "Fruit in season.", "Picked for you.", "Shop fruits", "Fruits"],
  [
    "field",
    "One shared route.",
    "More for growers.",
    "Explore aggregation",
    null,
  ],
];
function Harvest({ listings, compare }) {
  const { go, category, filter } = useContext(State);
  const [index, slide] = useState(0),
    [offset, shift] = useState(0);
  const [photo, title, accent, action, group] = slides[index];
  const options = Object.keys(crops).filter(
    (x) => fruits.includes(x) === (category === "Fruits"),
  );
  const cards = Array.from(
    { length: 4 },
    (_, i) => options[(offset + i) % options.length],
  );
  function prices(x) {
    if (x) compare(x);
    document
      .getElementById("prices")
      .scrollIntoView({ behavior: "smooth", block: "center" });
  }
  return (
    <>
      <section
        className="orchard"
        aria-label="Farm highlights"
        style={{
          backgroundImage:
            "linear-gradient(90deg,rgba(9,26,13,.88),rgba(12,28,13,.56) 44%,rgba(15,26,9,.08) 90%),linear-gradient(0deg,#07160765,transparent 35%),url(/" +
            photo +
            ".webp)",
        }}
      >
        <div className="wrap">
          <div className="eyebrow">
            <MapPin /> Ghaziabad & Delhi NCR
          </div>
          <h1 aria-live="polite">
            {title}
            <br />
            <em>{accent}</em>
          </h1>
          <p>
            {group
              ? "Buy directly from local growers. Compare mandi prices and see what farmers earn on every kilo."
              : "See how nearby orders share a truck, cut delivery costs and keep more income with farmers."}
          </p>
          <div className="actions">
            <button
              onClick={() => {
                if (group) filter(group);
                go(group ? 2 : 3);
              }}
            >
              {action}
              <ArrowRight />
            </button>
            <button onClick={() => prices()}>Compare prices</button>
          </div>
          <div className="slidebar">
            <div className="dots">
              {slides.map(([name], i) => (
                <button
                  key={name}
                  aria-label={"Slide " + (i + 1)}
                  aria-pressed={index === i}
                  onClick={() => slide(i)}
                />
              ))}
            </div>
            <div className="arrows">
              <button
                aria-label="Previous slide"
                onClick={() => slide((index + 2) % 3)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next slide"
                onClick={() => slide((index + 1) % 3)}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="harvest">
        <div className="between">
          <div>
            <div className="eyebrow">
              <Leaf /> Farm stand
            </div>
            <h2>Today’s harvest</h2>
          </div>
          <Categories
            choose={(x) => {
              filter(x);
              shift(0);
            }}
          />
          <div className="arrows">
            <button
              aria-label="Previous crops"
              onClick={() =>
                shift((offset + options.length - 4) % options.length)
              }
            >
              <ArrowLeft />
            </button>
            <button
              aria-label="Next crops"
              onClick={() => shift((offset + 4) % options.length)}
            >
              <ArrowRight />
            </button>
          </div>
        </div>
        <div className="picks">
          {cards.map((x) => {
            const price = Math.min(
              ...listings
                .filter((l) => l.crop === x && l.stock)
                .map((l) => l.price + 3),
            );
            return (
              <button key={x} onClick={() => prices(x)}>
                <img alt="" src={"/" + x + ".webp"} />
                <div className="between">
                  <h3>{x}</h3>
                  <b>{isFinite(price) ? rs(price) + "/kg" : "Sold out"}</b>
                </div>
                <div className="between">
                  Compare mandi price <ArrowRight />
                </div>
              </button>
            );
          })}
        </div>
        <button className="browse" onClick={() => go(2)}>
          Shop all {category.toLowerCase()} <ArrowRight />
        </button>
      </section>
    </>
  );
}

function Home({ orders, listings }) {
  const { feed } = useContext(State);
  const [crop, C] = useState("Tomato");
  const m = feed?.rates[crop]?.price ?? crops[crop][0],
    r = crops[crop][1],
    p = Math.min(
      ...listings.filter((l) => l.crop === crop && l.stock).map((l) => l.price),
    );
  const t = totals(orders);
  const max = Math.max(r, p + 3);
  return (
    <>
      <Harvest listings={listings} compare={C} />
      <Stats
        rows={[
          [
            "Middleman margin eliminated",
            rs(
              t.extra +
                t.saved +
                orders
                  .flatMap((o) => o.items)
                  .reduce((sum, p) => sum + p.qty * 3, 0),
            ),
            IndianRupee,
          ],
          [
            "Active farmers / FPOs",
            new Set(listings.filter((p) => p.stock).map((p) => p.name)).size,
            Users,
          ],
          [
            "Aggregated deliveries today",
            new Set(
              orders
                .filter((o) => o.route && o.date === day())
                .map((o) => o.route),
            ).size,
            Truck,
          ],
        ]}
      />
      <article id="prices">
        <div className="between">
          <div>
            <h2>
              <Scale /> Mandi vs. KisaanSetu
            </h2>
            <Quote crop={crop} />
          </div>
          <select
            aria-label="Compare crop"
            value={crop}
            onChange={(e) => C(e.target.value)}
          >
            {Object.keys(crops).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {isFinite(p) ? (
          [m, p].map((price, i) => {
            const fee = i ? 3 : r - m;
            return (
              <div key={i} className="comparison">
                <div className="between">
                  <h3>
                    {i ? "KisaanSetu" : "Traditional chain"}
                    {!!i && (
                      <small>
                        Farmer {Math.abs((p / m - 1) * 100).toFixed(1)}%{" "}
                        {p >= m ? "extra" : "less"}
                      </small>
                    )}
                  </h3>
                  <div>
                    Consumer pays <b>{rs(price + fee)}</b>{" "}
                    {!!i && <small>{impact(r - p - 3)}</small>}
                  </div>
                </div>
                <div className="track">
                  <div style={{ width: (100 * price) / max + "%" }}>
                    Farmer gets {rs(price)}
                  </div>
                  <div
                    className={i ? "fee" : "cut"}
                    style={{ width: (100 * fee) / max + "%" }}
                  >
                    {rs(fee)}
                  </div>
                </div>
                <p className={i ? "" : "amber"}>
                  {i ? "Transport & platform" : "Middlemen take"} {rs(fee)}/kg
                </p>
              </div>
            );
          })
        ) : (
          <p>Sold out</p>
        )}
      </article>
    </>
  );
}
const impact = (n) => (n >= 0 ? "You save " + rs(n) : rs(-n) + " above retail");
function Farmer({ listings, orders }) {
  const { set, feed } = useContext(State);
  const [crop, C] = useState("Tomato"),
    [price, P] = useState("24");
  const m = feed?.rates[crop]?.price ?? crops[crop][0],
    r = crops[crop][1];
  function add(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    set({
      orders,
      listings: [
        {
          id: listings.length,
          crop,
          price: +price,
          name: "Anand Farms",
          stock: +f.get("stock"),
          grade: f.get("grade"),
          date: f.get("date"),
          farm: f.get("farm"),
        },
        ...listings,
      ],
    });
    e.target.elements.stock.value = "";
  }
  return (
    <>
      <h1>Farmer dashboard</h1>
      <article>
        <h2>List produce · Anand Farms</h2>
        <form onSubmit={add} className="grid gap-4 md:grid-cols-3 mt-5">
          <label>
            Crop
            <select
              value={crop}
              onChange={(e) => {
                C(e.target.value);
                P(String(crops[e.target.value][2]));
              }}
            >
              {Object.keys(crops).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Quantity (kg)
            <input required name="stock" type="number" min="1" />
          </label>
          <label>
            Grade
            <select name="grade">
              <option>A</option>
              <option>B</option>
              <option>Organic</option>
            </select>
          </label>
          <label>
            Harvest date
            <input
              type="date"
              required
              defaultValue={day()}
              name="date"
              max={day()}
            />
          </label>
          <label>
            Expected price (₹/kg)
            <input
              type="number"
              min="2"
              required
              value={price}
              onChange={(e) => P(e.target.value)}
            />
          </label>
          <label>
            Locality
            <select name="farm">
              {Object.keys(farms).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <Quote crop={crop} />
          {price && (
            <small className="md:col-span-2">
              {rs(Math.abs(price - m))}/kg {price >= m ? "above" : "below"}{" "}
              mandi · {Math.round(Math.abs(1 - price / r) * 100)}%{" "}
              {price <= r ? "below" : "above"} retail
            </small>
          )}
          <button className="primary">Add listing</button>
        </form>
      </article>
      <article>
        <h2>Cluster listings</h2>
        <table>
          <thead>
            <tr>
              {[
                "Produce",
                "Grower",
                "Stock",
                "Grade",
                "Price/kg",
                "Status",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr key={l.id}>
                <td>
                  <img className="thumb" alt="" src={"/" + l.crop + ".webp"} />{" "}
                  {l.crop}
                </td>
                <td>{l.name}</td>
                <td>{l.stock} kg</td>
                <td>
                  <small>{l.grade}</small>
                </td>
                <td>{rs(l.price)}</td>
                <td>{l.stock ? "Active" : "Sold out"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </>
  );
}
function Shop({ listings }) {
  const [query, search] = useState("");
  const { buy, N, feed, category, filter } = useContext(State);
  const [bulk, B] = useState(false),
    [cart, K] = useState({}),
    [open, O] = useState(false),
    [area, A] = useState("");
  const min = bulk ? 20 : 1,
    items = listings.filter((p) => cart[p.id]);
  const visible = listings.filter(
    (p) =>
      fruits.includes(p.crop) === (category === "Fruits") &&
      p.crop.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const change = (p, n) => K({ ...cart, [p.id]: n });
  return (
    <>
      <div className="between">
        <h1>Marketplace</h1>
        <button className="primary" onClick={() => O(true)}>
          <ShoppingBasket /> Cart ({items.length})
        </button>
      </div>
      <div className="tabs">
        {["Retail consumer", "Bulk buyer · HoReCa / Kirana"].map((x, i) => (
          <button
            key={x}
            className={bulk === !!i ? "selected" : ""}
            onClick={() => {
              if (bulk !== !!i) {
                B(!!i);
                K({});
              }
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <p>
        Minimum {min} kg per listing {bulk && "· ₹1/kg off"} · Includes ₹3/kg
        logistics · Switching buyer clears cart
      </p>
      <div className="between">
        <Categories
          choose={(x) => {
            filter(x);
            search("");
          }}
        />
        <label className="search">
          <Search />
          <input
            placeholder={"Search " + category.toLowerCase()}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {!visible.length && <p>No matching {category.toLowerCase()}.</p>}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((p) => {
          const v = rate(p, bulk),
            m = feed?.rates[p.crop]?.price ?? crops[p.crop][0],
            r = crops[p.crop][1];
          return (
            <article key={p.id} className="product">
              <img loading="lazy" alt="" src={"/" + p.crop + ".webp"} />
              <div className="between">
                <h2>{p.crop}</h2>
                <b>{rs(v + 3)}/kg</b>
              </div>
              <h3 className="mt-4">{p.name}</h3>
              <p>
                {p.farm} · Grade {p.grade}
              </p>
              <p>
                Harvested {p.date} · {p.stock} kg left
              </p>
              <Quote crop={p.crop} />
              <small className="my-4">
                {impact(r - v - 3)} | Farmer earns {rs(Math.abs(v - m))}{" "}
                {v >= m ? "extra" : "less"}/kg
              </small>
              <button
                className="primary w-full"
                disabled={p.stock < min}
                onClick={() => {
                  change(p, cart[p.id] || min);
                  O(true);
                }}
              >
                {cart[p.id]
                  ? "Edit cart"
                  : p.stock < min
                    ? "Unavailable"
                    : "Add to cart"}
              </button>
            </article>
          );
        })}
      </div>
      {open && (
        <aside>
          <article>
            <div className="between">
              <h2>Your basket</h2>
              <button aria-label="Close" onClick={() => O(false)}>
                <X />
              </button>
            </div>
            {items.map((p) => (
              <div key={p.id} className="between my-5">
                <div>
                  {p.crop} · {rs((rate(p, bulk) + 3) * cart[p.id])}
                  <p>{p.name}</p>
                </div>
                <div className="flex items-center">
                  <button
                    disabled={cart[p.id] <= min}
                    onClick={() => change(p, cart[p.id] - 1)}
                  >
                    −
                  </button>
                  {cart[p.id]} kg
                  <button
                    disabled={cart[p.id] >= p.stock}
                    onClick={() => change(p, cart[p.id] + 1)}
                  >
                    +
                  </button>
                  <button aria-label="Remove" onClick={() => change(p, 0)}>
                    <X />
                  </button>
                </div>
              </div>
            ))}
            <label>
              Delivery locality
              <select value={area} onChange={(e) => A(e.target.value)}>
                <option value="">Select locality</option>
                {Object.keys(areas).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <button
              className="primary w-full mt-5"
              disabled={!items.length || !area}
              onClick={() => {
                if (buy([cart], area, bulk)) {
                  O(false);
                  K({});
                  A("");
                  N("Order placed");
                }
              }}
            >
              Place order ·{" "}
              {rs(
                items.reduce((s, p) => s + cart[p.id] * (rate(p, bulk) + 3), 0),
              )}
            </button>
          </article>
        </aside>
      )}
    </>
  );
}
function Routes({ orders, listings }) {
  const { set, buy } = useContext(State);
  const groups = {};
  for (const o of orders.filter(
    (x) => !String(x.route).startsWith("Delivered"),
  ))
    (groups[o.route || o.area] ??= []).push(o);
  const [choice, S] = useState("");
  const id = groups[choice] ? choice : Object.keys(groups).at(-1);
  const batch = groups[id] || [],
    done = batch[0]?.route;
  const result = batch.length ? plan(batch) : null;
  function merge() {
    const route = "Truck " + batch[0].id;
    set({
      listings,
      orders: orders.map((o) => (batch.includes(o) ? { ...o, route } : o)),
    });
    S(route);
  }
  return (
    <>
      <div className="between">
        <h1>Aggregation & logistics</h1>
        <button
          className="primary"
          onClick={() => {
            if (
              buy(
                [
                  { 0: 3, 1: 2 },
                  { 1: 4, 2: 3 },
                  { 0: 2, 2: 4 },
                ],
                "Indirapuram",
              )
            )
              S("Indirapuram");
          }}
        >
          Simulate 3 Locality Orders
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <article>
          <h2>Locality queue</h2>
          {!batch.length && <p>Place or simulate orders to start.</p>}
          {Object.entries(groups)
            .reverse()
            .map(([k, list]) => (
              <button
                key={k}
                className={"cluster " + (k === id ? "selected" : "")}
                onClick={() => S(k)}
              >
                {list[0].area} · {list.length}{" "}
                {list.length === 1 ? "order" : "orders"}
                <p>{list[0].route || "Pending"}</p>
              </button>
            ))}
          {batch.map((o) => (
            <p className="py-2" key={o.id}>
              #{o.id} · {o.items.map((p) => p.qty + " kg " + p.crop).join(", ")}
            </p>
          ))}
          {batch.length > 0 && !done && (
            <button className="primary mt-4" onClick={merge}>
              Optimize & Aggregate Route
            </button>
          )}
        </article>
        <div className="space-y-4 min-w-0">
          <article>
            <h2>
              <Route /> {done || "Pickup and delivery map"}
            </h2>
            <p className="mb-4">
              🟢 Farm pickup · 🔵 Buyer drop-off{" "}
              {done && "· " + result.km.toFixed(1) + " km"}
            </p>
            <MapView batch={batch} line={done ? result.line : []} />
          </article>
          {done && (
            <article>
              <div className="between">
                {[
                  ["Distance saved", result.saved.toFixed(1) + " km"],
                  ["Transport / order", rs(result.split)],
                  ["Farmer trip savings", rs(result.saved * 12)],
                  ["Farmer gain vs mandi", rs(totals(batch).extra)],
                ].map(([a, b]) => (
                  <div key={a}>
                    {a}
                    <strong>{b}</strong>
                  </div>
                ))}
              </div>
              <p>
                Estimated straight-line trips at ₹12/km. Trip savings assume
                growers cover transport. Mandi gain excludes transport.
              </p>
            </article>
          )}
        </div>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Session />);
