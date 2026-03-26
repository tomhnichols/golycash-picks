const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  const ADMIN_PASS = process.env.ADMIN_PASSWORD || "gyc2025admin";

  // GET — obtener configuración actual
  if (event.httpMethod === "GET") {
    try {
      const store = getStore("gyc-config");
      const config = await store.get("stakaz-config", { type: "json" });
      return {
        statusCode: 200, headers,
        body: JSON.stringify(config || {
          plata:    { precio: 150, activo: true, deporte: "", fecha: "", desc: "", channelId: "-1003594726417" },
          oro:      { precio: 250, activo: true, deporte: "", fecha: "", desc: "", channelId: "-1003745608344" },
          diamante: { precio: 300, activo: true, deporte: "", fecha: "", desc: "", channelId: "-1003706690044" },
          cupos: 25
        })
      };
    } catch(e) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
    }
  }

  // POST — guardar configuración
  if (event.httpMethod === "POST") {
    let body;
    try { body = JSON.parse(event.body); } 
    catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON" }) }; }

    if (body.password !== ADMIN_PASS) {
      return { statusCode: 401, headers, body: JSON.stringify({ error: "No autorizado" }) };
    }

    try {
      const store = getStore("gyc-config");
      await store.setJSON("stakaz-config", body.config);
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    } catch(e) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
    }
  }

  return { statusCode: 405, headers, body: "Method Not Allowed" };
};
