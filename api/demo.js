import { createClient } from "@supabase/supabase-js";
import { seed, crops } from "../engine.mjs";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    const url = process.env.VITE_SUPABASE_URL;
    const key =
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!url || !key) {
      return res.status(500).json({
        error: "Missing Supabase configuration",
      });
    }

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    const token = authorization.slice(7);

    const supabase = createClient(url, key, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return res.status(401).json({
        error: "Invalid or expired session",
      });
    }

    // Load existing data or initialize demo
    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("demo_state")
        .select("payload, version")
        .eq("owner", user.id)
        .maybeSingle();

      if (error) throw error;

      return res.status(200).json({
        email: user.email,
        version: data?.version ?? 0,
        data: data?.payload ?? seed(),
      });
    }

    // Save listings and orders
    if (req.method === "PUT") {
      const { data, version } = req.body ?? {};

      const valid =
        Number.isSafeInteger(version) &&
        version >= 0 &&
        Array.isArray(data?.orders) &&
        Array.isArray(data?.listings) &&
        data.listings.every(
          (p) =>
            Object.hasOwn(crops, p.crop) &&
            Number.isSafeInteger(p.stock) &&
            p.stock >= 0 &&
            Number.isFinite(p.price) &&
            p.price >= 0
        ) &&
        data.orders.every(
          (o) =>
            Array.isArray(o.items) &&
            o.items.every(
              (p) =>
                Object.hasOwn(crops, p.crop) &&
                Number.isSafeInteger(p.qty) &&
                p.qty > 0
            )
        );

      if (!valid) {
        return res.status(400).json({
          error: "Invalid application data",
        });
      }

      if (version === 0) {
        const { error } = await supabase
          .from("demo_state")
          .insert({
            owner: user.id,
            payload: data,
            version: 1,
          });

        if (error?.code === "23505") {
          return res.status(409).json({
            error: "Data changed. Reload the page.",
          });
        }

        if (error) throw error;

        return res.status(200).json({
          version: 1,
        });
      }

      const { data: updated, error } =
        await supabase
          .from("demo_state")
          .update({
            payload: data,
            version: version + 1,
            updated_at: new Date().toISOString(),
          })
          .eq("owner", user.id)
          .eq("version", version)
          .select("version")
          .maybeSingle();

      if (error) throw error;

      if (!updated) {
        return res.status(409).json({
          error: "Data changed. Reload the page.",
        });
      }

      return res.status(200).json({
        version: updated.version,
      });
    }

    res.setHeader("Allow", "GET, PUT");

    return res.status(405).json({
      error: "Method not allowed",
    });
  } catch (error) {
    console.error("Database error:", error);

    return res.status(500).json({
      error: "Database operation failed",
    });
  }
}