const { getStore } = require("@netlify/blobs");

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  };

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
};
