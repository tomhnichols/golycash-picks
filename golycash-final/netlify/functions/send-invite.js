async function telegramRequest(token, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return response.json();
}

async function createInviteLink(token, chatId) {
  const expireDate = Math.floor(Date.now() / 1000) + 60 * 60 * 12;
  const res = await telegramRequest(token, "createChatInviteLink", {
    chat_id: chatId,
    member_limit: 1,
    expire_date: expireDate
  });
  return res.result?.invite_link || null;
}

async function sendEmailBrevo(to, name, tier, inviteLink) {
  const BREVO_KEY = process.env.BREVO_API_KEY;
  const SENDER_EMAIL = process.env.GMAIL_USER;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": BREVO_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      sender: { name: "Gol y Cash Picks", email: SENDER_EMAIL },
      to: [{ email: to, name: name }],
      subject: "🎯 Tu Stakazo está listo — Link de acceso",
      htmlContent: `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="background:#060A10;color:#EEF2F8;font-family:Arial,sans-serif;padding:0;margin:0">
<div style="max-width:520px;margin:0 auto;padding:40px 24px">
  <div style="text-align:center;margin-bottom:32px">
    <h1 style="font-size:1.8rem;margin:0;color:#EEF2F8">Gol y <em style="color:#6A9FD8">Cash</em> Picks</h1>
    <p style="color:#5A6E84;font-size:.8rem;letter-spacing:2px;text-transform:uppercase;margin:6px 0 0">Información que vale dinero</p>
  </div>
  <div style="background:#0A0F1A;border-radius:12px;padding:32px;border:1px solid rgba(26,79,160,.3)">
    <h2 style="color:#2ECC71;margin:0 0 16px">🎉 ¡Tu Stakazo está listo!</h2>
    <p style="margin:0 0 8px">Hola <strong>${name}</strong>,</p>
    <p style="color:#8AA0B8;margin:0 0 24px">Tu pago fue confirmado. Aquí está tu link de acceso al canal privado de Telegram con tu pick <strong style="color:#EEF2F8">${tier}</strong>:</p>
    <div style="background:#060A10;border:1px solid rgba(26,79,160,.3);border-left:3px solid #2E6FCC;border-radius:8px;padding:20px;margin-bottom:24px">
      <p style="font-size:.7rem;color:#5A6E84;text-transform:uppercase;letter-spacing:2px;margin:0 0 10px">Tu link de acceso</p>
      <a href="${inviteLink}" style="color:#6A9FD8;font-size:.95rem;font-weight:bold;word-break:break-all;text-decoration:none">${inviteLink}</a>
    </div>
    <p style="color:#5A6E84;font-size:.8rem;margin:0 0 24px">⚠️ Este link expira en 12 horas y es de un solo uso. Úsalo pronto.</p>
    <div style="text-align:center">
      <a href="${inviteLink}" style="display:inline-block;background:#229ED9;color:#fff;padding:14px 32px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:.9rem">Entrar al canal ahora</a>
    </div>
  </div>
  <p style="text-align:center;color:#5A6E84;font-size:.75rem;margin-top:24px">¿Problemas? <a href="https://t.me/GyCPicks" style="color:#6A9FD8">@GyCPicks</a></p>
</div>
</body>
</html>`,
      textContent: `Hola ${name},\n\nTu pick ${tier} está listo.\n\nLink de acceso: ${inviteLink}\n\n⚠️ Expira en 12h · Solo 1 uso\n\n¿Problemas? @GyCPicks`
    })
  });
  return res.json();
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };

  const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const ADMIN_CHAT_ID  = process.env.ADMIN_TELEGRAM_CHAT_ID;
  const STRIPE_SECRET  = process.env.STRIPE_SECRET_KEY;

  let body;
  try { body = JSON.parse(event.body); }
  catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) }; }

  const { sessionId } = body;
  if (!sessionId) return { statusCode: 400, headers, body: JSON.stringify({ error: "No sessionId" }) };

  const stripeRes = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { "Authorization": `Bearer ${STRIPE_SECRET}` }
  });
  const session = await stripeRes.json();

  if (!stripeRes.ok || session.payment_status !== "paid") {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Pago no completado" }) };
  }

  const { customer_email, metadata } = session;
  const channelChatId = metadata?.channel_chat_id;
  const tier          = metadata?.tier || "Stakazo";
  const customerName  = metadata?.customer_name || "Cliente";
  const customerPhone = metadata?.customer_phone || "—";
  const amount        = (session.amount_total / 100).toFixed(2);
  const currency      = (session.currency || "mxn").toUpperCase();

  try {
    const inviteLink = await createInviteLink(TELEGRAM_TOKEN, channelChatId);

    // 1. Notificación admin Telegram
    await telegramRequest(TELEGRAM_TOKEN, "sendMessage", {
      chat_id: ADMIN_CHAT_ID,
      text: `🎯 <b>¡Nuevo Stakazo vendido!</b>\n\n👤 <b>${customerName}</b>\n📧 ${customer_email}\n📱 ${customerPhone}\n🏆 Tier: <b>${tier}</b>\n💰 Monto: <b>$${amount} ${currency}</b>\n\n🔗 <b>Link:</b>\n${inviteLink || "Error"}\n\n<i>Expira en 12h · Solo 1 uso</i>`,
      parse_mode: "HTML"
    });

    // 2. Email al cliente via Brevo
    let emailResult = null;
    if (customer_email && inviteLink) {
      emailResult = await sendEmailBrevo(customer_email, customerName, tier, inviteLink);
    }

    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, inviteLink, emailResult }) };

  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: err.message }) };
  }
};
