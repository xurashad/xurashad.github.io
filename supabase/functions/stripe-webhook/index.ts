import { createClient } from "npm:@supabase/supabase-js@2";

type PaidPlan = "pro" | "max";
type BillingCycle = "monthly" | "annual";

interface ResolvedPlanInfo {
  targetPlan: PaidPlan;
  billingCycle: BillingCycle;
  durationDays: number;
}

const MAX_WEBHOOK_AGE_SECONDS = 300;
const encoder = new TextEncoder();

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(",").map((part) => part.trim());
  let timestampStr = "";
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, val] = part.split("=", 2);
    if (key === "t" && val) {
      timestampStr = val;
    } else if (key === "v1" && val) {
      signatures.push(val);
    }
  }

  const timestamp = Number(timestampStr);
  if (!Number.isFinite(timestamp) || signatures.length === 0) {
    return false;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > MAX_WEBHOOK_AGE_SECONDS) {
    return false;
  }

  const signedPayload = `${timestampStr}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(signedPayload),
  );
  const expectedHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return signatures.some((sig) =>
    timingSafeEqualHex(sig.toLowerCase(), expectedHex.toLowerCase()),
  );
}

function resolvePlanFromPaymentLinkOrAmount(
  paymentLinkId: string | null | undefined,
  amountPence: number | null | undefined,
  currency?: string | null,
  priceId?: string | null,
): ResolvedPlanInfo | null {
  const plinkProMonthly = Deno.env.get("STRIPE_PLINK_PRO_MONTHLY") ?? "";
  const plinkProAnnual = Deno.env.get("STRIPE_PLINK_PRO_ANNUAL") ?? "";
  const plinkMaxMonthly = Deno.env.get("STRIPE_PLINK_MAX_MONTHLY") ?? "";
  const plinkMaxAnnual = Deno.env.get("STRIPE_PLINK_MAX_ANNUAL") ?? "";

  if (paymentLinkId) {
    if (plinkProMonthly && paymentLinkId === plinkProMonthly) {
      return { targetPlan: "pro", billingCycle: "monthly", durationDays: 30 };
    }
    if (plinkProAnnual && paymentLinkId === plinkProAnnual) {
      return { targetPlan: "pro", billingCycle: "annual", durationDays: 365 };
    }
    if (plinkMaxMonthly && paymentLinkId === plinkMaxMonthly) {
      return { targetPlan: "max", billingCycle: "monthly", durationDays: 30 };
    }
    if (plinkMaxAnnual && paymentLinkId === plinkMaxAnnual) {
      return { targetPlan: "max", billingCycle: "annual", durationDays: 365 };
    }
  }

  const priceProMonthly = Deno.env.get("STRIPE_PRICE_PRO_MONTHLY") ?? "";
  const priceProAnnual = Deno.env.get("STRIPE_PRICE_PRO_ANNUAL") ?? "";
  const priceMaxMonthly = Deno.env.get("STRIPE_PRICE_MAX_MONTHLY") ?? "";
  const priceMaxAnnual = Deno.env.get("STRIPE_PRICE_MAX_ANNUAL") ?? "";

  if (priceId) {
    if (priceProMonthly && priceId === priceProMonthly) {
      return { targetPlan: "pro", billingCycle: "monthly", durationDays: 30 };
    }
    if (priceProAnnual && priceId === priceProAnnual) {
      return { targetPlan: "pro", billingCycle: "annual", durationDays: 365 };
    }
    if (priceMaxMonthly && priceId === priceMaxMonthly) {
      return { targetPlan: "max", billingCycle: "monthly", durationDays: 30 };
    }
    if (priceMaxAnnual && priceId === priceMaxAnnual) {
      return { targetPlan: "max", billingCycle: "annual", durationDays: 365 };
    }
  }

  const normalizedCurrency = (currency ?? "gbp").toLowerCase();
  if (normalizedCurrency === "gbp") {
    if (amountPence === 1000) {
      return { targetPlan: "pro", billingCycle: "monthly", durationDays: 30 };
    }
    if (amountPence === 2000) {
      return { targetPlan: "max", billingCycle: "monthly", durationDays: 30 };
    }
    if (amountPence === 6000) {
      return { targetPlan: "pro", billingCycle: "annual", durationDays: 365 };
    }
    if (amountPence === 12000) {
      return { targetPlan: "max", billingCycle: "annual", durationDays: 365 };
    }
  }

  return null;
}

function parseClientReferenceId(raw: string | null | undefined): {
  orderType: "subscription" | "gift_code";
  userId: string | null;
  claimToken: string | null;
} {
  const ref = (raw ?? "").trim();

  const giftUserMatch = ref.match(
    /^gift_u_([0-9a-fA-F-]{36})_([A-Za-z0-9_-]{12,64})$/,
  );
  if (giftUserMatch) {
    return {
      orderType: "gift_code",
      userId: giftUserMatch[1],
      claimToken: giftUserMatch[2],
    };
  }

  const giftGuestMatch = ref.match(/^gift_g_([A-Za-z0-9_-]{12,64})$/);
  if (giftGuestMatch) {
    return {
      orderType: "gift_code",
      userId: null,
      claimToken: giftGuestMatch[1],
    };
  }

  const subUserMatch = ref.match(/^sub_u_([0-9a-fA-F-]{36})$/);
  if (subUserMatch) {
    return {
      orderType: "subscription",
      userId: subUserMatch[1],
      claimToken: null,
    };
  }

  const bareUuidMatch = ref.match(/^[0-9a-fA-F-]{36}$/);
  if (bareUuidMatch) {
    return {
      orderType: "subscription",
      userId: ref,
      claimToken: null,
    };
  }

  return {
    orderType: "subscription",
    userId: null,
    claimToken: null,
  };
}

async function fetchStripeSubscription(
  subscriptionId: string,
  stripeSecretKey: string,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(
      `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
      {
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
        },
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function markGiftSubscriptionCancelAtPeriodEnd(
  subscriptionId: string,
  stripeSecretKey: string,
): Promise<void> {
  const body = new URLSearchParams({
    cancel_at_period_end: "true",
    "metadata[observatory_order_type]": "gift_code",
  });
  const res = await fetch(
    `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    },
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to cancel gift subscription auto-renew (${res.status}): ${errText}`);
  }
}

function isoFromUnixSeconds(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return new Date(value * 1000).toISOString();
}

function extractPeriodEndFromSubscription(sub: Record<string, unknown>): string | null {
  const items = sub.items as { data?: Array<Record<string, unknown>> } | undefined;
  const firstItem = items?.data?.[0];
  return (
    isoFromUnixSeconds(sub.current_period_end) ??
    isoFromUnixSeconds(firstItem?.current_period_end)
  );
}

function extractPlanFromSubscriptionObject(
  sub: Record<string, unknown>,
): ResolvedPlanInfo | null {
  const items = sub.items as { data?: Array<Record<string, unknown>> } | undefined;
  const firstItem = items?.data?.[0];
  const price = (firstItem?.price ?? firstItem?.plan) as
    | { id?: string; unit_amount?: number; amount?: number; currency?: string }
    | undefined;
  const priceId = typeof price?.id === "string" ? price.id : null;
  const unitAmount =
    typeof price?.unit_amount === "number"
      ? price.unit_amount
      : typeof price?.amount === "number"
        ? price.amount
        : null;
  const currency = typeof price?.currency === "string" ? price.currency : typeof sub.currency === "string" ? sub.currency : "gbp";
  return resolvePlanFromPaymentLinkOrAmount(null, unitAmount, currency, priceId);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "";
  const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY") ?? "";

  if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
    return new Response(
      JSON.stringify({ error: "Missing Supabase or Stripe webhook configuration" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const rawBody = await req.text();
  const signatureHeader = req.headers.get("stripe-signature");

  const validSignature = await verifyStripeSignature(
    rawBody,
    signatureHeader,
    webhookSecret,
  );
  if (!validSignature) {
    return new Response(JSON.stringify({ error: "Invalid Stripe signature" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let event: {
    id?: string;
    type?: string;
    data?: { object?: Record<string, unknown> };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const eventType = event.type ?? "";
  const obj = event.data?.object ?? {};

  try {
    if (
      eventType === "checkout.session.completed" ||
      eventType === "checkout.session.async_payment_succeeded"
    ) {
      const paymentStatus = typeof obj.payment_status === "string" ? obj.payment_status : "";
      if (paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
        return new Response(
          JSON.stringify({ ok: true, skipped: `payment_${paymentStatus || "unpaid"}` }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      const sessionId = typeof obj.id === "string" ? obj.id : "";
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      const subscriptionId =
        typeof obj.subscription === "string" ? obj.subscription : null;
      const paymentIntentId =
        typeof obj.payment_intent === "string" ? obj.payment_intent : null;
      const paymentLinkId =
        typeof obj.payment_link === "string" ? obj.payment_link : null;
      const clientReferenceId =
        typeof obj.client_reference_id === "string"
          ? obj.client_reference_id
          : null;
      const customerDetails = obj.customer_details as
        | { email?: string | null }
        | undefined;
      const customerEmail =
        (typeof customerDetails?.email === "string"
          ? customerDetails.email
          : null) ??
        (typeof obj.customer_email === "string" ? obj.customer_email : null);
      const amountSubtotal =
        typeof obj.amount_subtotal === "number"
          ? obj.amount_subtotal
          : typeof obj.amount_total === "number"
            ? obj.amount_total
            : 0;
      const amountTotal =
        typeof obj.amount_total === "number" ? obj.amount_total : amountSubtotal;
      const currency =
        typeof obj.currency === "string" ? obj.currency : "gbp";

      const resolvedPlan = resolvePlanFromPaymentLinkOrAmount(
        paymentLinkId,
        amountSubtotal,
        currency,
      );
      if (!resolvedPlan) {
        console.error("[stripe-webhook] Could not map checkout session plan", {
          sessionId,
          paymentLinkId,
          amountSubtotal,
          currency,
        });
        return new Response(
          JSON.stringify({ error: "Unrecognized checkout plan" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }

      const refInfo = parseClientReferenceId(clientReferenceId);
      let periodEndIso: string | null = null;

      if (subscriptionId && stripeSecretKey) {
        if (refInfo.orderType === "gift_code") {
          await markGiftSubscriptionCancelAtPeriodEnd(
            subscriptionId,
            stripeSecretKey,
          );
        } else {
          const subObj = await fetchStripeSubscription(
            subscriptionId,
            stripeSecretKey,
          );
          if (subObj) {
            periodEndIso = extractPeriodEndFromSubscription(subObj);
          }
        }
      }

      const { data, error } = await supabase.rpc("fulfill_stripe_checkout", {
        p_stripe_session_id: sessionId,
        p_stripe_event_id: event.id ?? null,
        p_order_type: refInfo.orderType,
        p_target_plan: resolvedPlan.targetPlan,
        p_billing_cycle: resolvedPlan.billingCycle,
        p_duration_days: resolvedPlan.durationDays,
        p_amount_gbp_pence: amountTotal,
        p_currency: currency,
        p_user_id: refInfo.userId,
        p_customer_email: customerEmail,
        p_stripe_customer_id: customerId,
        p_stripe_subscription_id: subscriptionId,
        p_stripe_payment_intent_id: paymentIntentId,
        p_stripe_payment_link_id: paymentLinkId,
        p_client_reference_id: clientReferenceId,
        p_claim_token: refInfo.claimToken,
        p_period_end: periodEndIso,
        p_metadata: {
          mode: obj.mode ?? null,
          payment_status: obj.payment_status ?? null,
        },
      });

      if (error) {
        console.error("[stripe-webhook] fulfill_stripe_checkout failed:", error);
        return new Response(JSON.stringify({ error: "Webhook processing failed" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ ok: true, result: data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (eventType === "invoice.paid") {
      const parent = obj.parent as
        | {
            subscription_details?: {
              subscription?: string;
              metadata?: Record<string, unknown>;
            };
          }
        | undefined;
      if (parent?.subscription_details?.metadata?.observatory_order_type === "gift_code") {
        return new Response(
          JSON.stringify({ ok: true, skipped: "gift_subscription" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      const subscriptionId =
        typeof obj.subscription === "string"
          ? obj.subscription
          : typeof parent?.subscription_details?.subscription === "string"
            ? parent.subscription_details.subscription
            : null;
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      const currency = typeof obj.currency === "string" ? obj.currency : "gbp";
      const lines = obj.lines as
        | {
            data?: Array<{
              period?: { end?: number };
              price?: { id?: string; unit_amount?: number };
              pricing?: {
                unit_amount_decimal?: string;
                price_details?: { price?: string };
              };
            }>;
          }
        | undefined;
      const firstLine = lines?.data?.[0];
      const periodEndIso = isoFromUnixSeconds(firstLine?.period?.end);
      const priceId =
        typeof firstLine?.price?.id === "string"
          ? firstLine.price.id
          : typeof firstLine?.pricing?.price_details?.price === "string"
            ? firstLine.pricing.price_details.price
            : null;
      const decimalUnit = firstLine?.pricing?.unit_amount_decimal
        ? Number(firstLine.pricing.unit_amount_decimal)
        : NaN;
      const unitAmount =
        typeof firstLine?.price?.unit_amount === "number"
          ? firstLine.price.unit_amount
          : Number.isFinite(decimalUnit)
            ? Math.round(decimalUnit)
            : typeof obj.amount_paid === "number"
              ? obj.amount_paid
              : null;
      const resolvedPlan = resolvePlanFromPaymentLinkOrAmount(
        null,
        unitAmount,
        currency,
        priceId,
      );

      if (subscriptionId) {
        const { error } = await supabase.rpc("sync_stripe_subscription", {
          p_stripe_subscription_id: subscriptionId,
          p_stripe_customer_id: customerId,
          p_status: "active",
          p_target_plan: resolvedPlan?.targetPlan ?? null,
          p_billing_cycle: resolvedPlan?.billingCycle ?? null,
          p_period_end: periodEndIso,
          p_cancel_at_period_end: false,
        });
        if (error) {
          console.error("[stripe-webhook] invoice.paid sync failed:", error);
          return new Response(
            JSON.stringify({ error: "Subscription sync failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      }
    }

    if (
      eventType === "customer.subscription.updated" ||
      eventType === "customer.subscription.deleted"
    ) {
      const metadata = obj.metadata as Record<string, unknown> | undefined;
      if (metadata?.observatory_order_type === "gift_code") {
        return new Response(
          JSON.stringify({ ok: true, skipped: "gift_subscription" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      const subscriptionId = typeof obj.id === "string" ? obj.id : null;
      const customerId = typeof obj.customer === "string" ? obj.customer : null;
      const status =
        eventType === "customer.subscription.deleted"
          ? "canceled"
          : typeof obj.status === "string"
            ? obj.status
            : "active";
      const cancelAtPeriodEnd = Boolean(obj.cancel_at_period_end);
      const periodEndIso = extractPeriodEndFromSubscription(obj);
      const resolvedPlan = extractPlanFromSubscriptionObject(obj);

      if (subscriptionId) {
        const { error } = await supabase.rpc("sync_stripe_subscription", {
          p_stripe_subscription_id: subscriptionId,
          p_stripe_customer_id: customerId,
          p_status: status,
          p_target_plan: resolvedPlan?.targetPlan ?? null,
          p_billing_cycle: resolvedPlan?.billingCycle ?? null,
          p_period_end: periodEndIso,
          p_cancel_at_period_end: cancelAtPeriodEnd,
        });
        if (error) {
          console.error("[stripe-webhook] subscription sync failed:", error);
          return new Response(
            JSON.stringify({ error: "Subscription sync failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[stripe-webhook] Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Webhook processing failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
