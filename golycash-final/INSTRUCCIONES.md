# Gol y Cash Picks — Instrucciones de despliegue

## Paso 1 — Subir a GitHub
1. Crea una cuenta en github.com si no tienes
2. Crea un repositorio nuevo (privado recomendado)
3. Sube todos estos archivos

## Paso 2 — Conectar con Netlify
1. Ve a netlify.com → "Add new site" → "Import from GitHub"
2. Selecciona tu repositorio
3. Build command: npm install
4. Publish directory: public
5. Clic en "Deploy"

## Paso 3 — Variables de entorno
1. Netlify → tu sitio → Site Settings → Environment Variables
2. Agrega todas las variables del archivo VARIABLES_NETLIFY.txt

## Paso 4 — Registrar Webhook en Stripe
1. Ve a Stripe Dashboard → Developers → Webhooks
2. "Add endpoint"
3. URL: https://TU-SITIO.netlify.app/api/webhook
4. Evento: checkout.session.completed
5. Copia el Signing secret → ponlo en STRIPE_WEBHOOK_SECRET en Netlify

## Paso 5 — Para cada Stakazo nuevo
1. Crea un canal privado en Telegram
2. Agrega tu bot como admin (con permiso de invitar)
3. Obtén el Chat ID del canal con @userinfobot
4. Usa ese ID en el formulario del sitio cuando publiques el Stakazo

## Prueba final
- Tarjeta de prueba Stripe: 4242 4242 4242 4242
- Fecha: cualquiera futura | CVV: cualquiera
- Al pagar, recibirás notificación en tu Telegram con el link de invitación
