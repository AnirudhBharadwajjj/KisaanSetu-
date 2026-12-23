import React, { useState } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { ShoppingBasket, IndianRupee, Users, MapPin } from "lucide-react";
import { totals, crops, day } from "./engine.mjs";
import { Stats, rs } from "./main";
export default function Analytics({ orders }) {
  const [crop, C] = useState("Tomato");
  const { extra, saved, revenue } = totals(orders);
  const h = crops[crop][3];
  const data = Array.from({ length: 14 }, (_, i) => ({
    date: day(i - 6).slice(5),
    Mandi: h[i],
    Projected:
      i >= 6 ? +(h[6] + ((h[6] - h[0]) * (i - 6)) / 6).toFixed(2) : null,
  }));
  const ledger = {};
  for (const o of orders)
    for (const item of o.items) {
      const row = (ledger[item.name] ??= { kg: 0, total: 0 });
      row.kg += item.qty;
      row.total += item.price * item.qty;
    }
  return (
    <>
      <h1>FPO analytics</h1>
      <Stats
        rows={[
          ["Total orders", orders.length, ShoppingBasket],
          ["Farmer extra income", rs(extra), IndianRupee],
          ["Consumer savings", rs(saved), Users],
          [
            "Active clusters",
            new Set(
              orders
                .filter((o) => !String(o.route).startsWith("Delivered"))
                .map((o) => o.area),
            ).size,
            MapPin,
          ],
        ]}
      />
      <article>
        <div className="between">
          <h2>Demand forecast · Mandi price (₹/kg)</h2>
          <select
            aria-label="Forecast crop"
            value={crop}
            onChange={(e) => C(e.target.value)}
          >
            {Object.keys(crops).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <p className="mb-4">
          7 days of simulated Agmarknet rates · 7-day linear projection
        </p>
        <ResponsiveContainer width="100%" height={270}>
          <LineChart data={data}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="date" />
            <YAxis width={35} domain={["dataMin - 2", "dataMax + 2"]} />
            <Tooltip />
            <Legend />
            <Line dataKey="Mandi" stroke="#059669" strokeWidth={3} />
            <Line
              dataKey="Projected"
              stroke="#D97706"
              strokeDasharray="6 5"
              strokeWidth={3}
            />
          </LineChart>
        </ResponsiveContainer>
      </article>
      <article>
        <div className="between">
          <h2>Farmer & FPO payouts</h2>
          <b>Gross revenue {rs(revenue)}</b>
        </div>
        <table>
          <thead>
            <tr>
              <th>Grower</th>
              <th>Volume</th>
              <th>Payout</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(ledger).map(([name, row]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{row.kg} kg</td>
                <td>{rs(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>
    </>
  );
}
