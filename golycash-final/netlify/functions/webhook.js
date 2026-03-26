async function telegramRequest(token, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return response.json();
}

async function createInviteLink(token, chatId) {
  const expireDate = Math.floor(Date.now() / 1000) + 60 * 60 * 48;
  const res = await telegramRequest(token, "createChatInviteLink", {
    chat_id: chatId,
    member_limit: 1,
    expire_date: expireDate
  });
  return res.result?.invite_link || null;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method Not Allowed" };

  const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const ADMIN_CHAT_ID  = process.env.ADMIN_TELEGRAM_CHAT_ID;

  let stripeEvent;
  try {
    stripeEvent = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: "Invalid JSON" };
  }

  // Manejar tanto Stripe v1 como v2
  let session = null;
  let customerEmail = null;
  let metadata = null;

  // Stripe v1 format
  if (stripeEvent.type === "checkout.session.completed") {
    session = stripeEvent.data.object;
    customerEmail = session.customer_email;
    metadata = session.metadata;
  }

  // Stripe v2 format
  if (stripeEvent.data && stripeEvent.data.object && stripeEvent.data.object.object === "checkout.session") {
    session = stripeEvent.data.object;
    customerEmail = session.customer_email || session.customer_details?.email;
    metadata = session.metadata;
  }

  // Notificar siempre al admin con el raw event para debug
  try {
    await telegramRequest(TELEGRAM_TOKEN, "sendMessage", {
      chat_id: ADMIN_CHAT_ID,
      text: `📨 Webhook recibido\nTipo: ${stripeEvent.type || "desconocido"}\nEmail: ${customerEmail || "sin email"}\nMetadata: ${JSON.stringify(metadata || {})}`,
      parse_mode: "HTML"
    });
  } catch(e) {}

  if (session && customerEmail) {
    const channelChatId = metadata?.channel_chat_id;
    const tier          = metadata?.tier || "Stakazo";
    const customerName  = metadata?.customer_name || "Cliente";
    const customerPhone = metadata?.customer_phone || "—";
    const amount        = session.amount_total ? (session.amount_total / 100).toFixed(2) : "—";
    const currency      = (session.currency || "mxn").toUpperCase();

    try {
      let inviteLink = null;
      if (channelChatId) {
        inviteLink = await createInviteLink(TELEGRAM_TOKEN, channelChatId);
      }

      const adminMsg = `🎯 <b>¡Nuevo Stakazo vendido!</b>\n\n👤 <b>${customerName}</b>\n📧 ${customerEmail}\n📱 ${customerPhone}\n🏆 Tier: <b>${tier}</b>\n💰 Monto: <b>$${amount} ${currency}</b>\n\n🔗 <b>Link de invitación:</b>\n${inviteLink || "Error generando link — channel_chat_id: " + channelChatId}\n\n<i>Expira en 48h · Solo 1 uso</i>`;

      await telegramRequest(TELEGRAM_TOKEN, "sendMessage", {
        chat_id: ADMIN_CHAT_ID,
        text: adminMsg,
        parse_mode: "HTML"
      });

    } catch (err) {
      await telegramRequest(TELEGRAM_TOKEN, "sendMessage", {
        chat_id: ADMIN_CHAT_ID,
        text: `⚠️ Error: ${err.message}`,
        parse_mode: "HTML"
      });
    }
  }

  return { statusCode: 200, body: "OK" };
};
