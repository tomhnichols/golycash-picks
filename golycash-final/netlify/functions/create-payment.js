exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  };

  let body;
  try { body = JSON.parse(event.body); }
  catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) }; }

  const { tier, price, channelChatId, customerName, customerEmail, customerPhone } = body;

  if (!tier || !price || !channelChatId || !customerEmail) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Faltan datos requeridos" }) };
  }

  const tierNames = {
    plata:    "🥈 Stakazo Plata — Pick Confiable",
    oro:      "🥇 Stakazo Oro — Pick Premium",
    diamante: "💎 Stakazo Diamante — Pick Elite"
  };

  const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
  const SITE_URL = process.env.SITE_URL;

  const params = new URLSearchParams();
  params.append("payment_method_types[]", "card");
  params.append("mode", "payment");
  params.append("customer_email", customerEmail);
  params.append("line_items[0][quantity]", "1");
  params.append("line_items[0][price_data][currency]", "mxn");
  params.append("line_items[0][price_data][unit_amount]", String(Math.round(price * 100)));
  params.append("line_items[0][price_data][product_data][name]", tierNames[tier] || "Stakazo");
  params.append("line_items[0][price_data][product_data][description]", "Pick deportivo premium · Gol y Cash Picks");
  params.append("metadata[tier]", tier);
  params.append("metadata[channel_chat_id]", channelChatId);
  params.append("metadata[customer_name]", customerName || "");
  params.append("metadata[customer_phone]", customerPhone || "");
  params.append("success_url", `${SITE_URL}/success.html?session_id={CHECKOUT_SESSION_ID}`);
  params.append("cancel_url", `${SITE_URL}/#stakaz`);

  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: params.toString()
    });

    const data = await response.json();

    if (!response.ok) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: data.error?.message || "Stripe error" }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ url: data.url }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
