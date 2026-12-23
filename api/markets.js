import { source, parse } from "../market.mjs";
import { crops } from "../engine.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    const response = await fetch(source, {
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(
        `Mandi source returned ${response.status}`
      );
    }

    const html = await response.text();
    const parsed = parse(html);

    const rates = Object.fromEntries(
      Object.entries(parsed).filter(([crop]) =>
        Object.hasOwn(crops, crop)
      )
    );

    if (!Object.keys(rates).length) {
      throw new Error("No recent mandi prices");
    }

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=900"
    );

    return res.status(200).json({
      rates,
      checked: Date.now(),
      stale: false,
    });
  } catch (error) {
    console.error("Mandi feed error:", error);

    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
      rates: {},
      stale: true,
      checked: Date.now(),
    });
  }
}