# 💳 Credit Card Tracker — Guía de Despliegue (Web)

> React + Vite + Supabase · Funciona en cualquier navegador · Diseño responsivo para móvil y escritorio

---

## Paso 1 — Configurar Supabase (base de datos en la nube)

### 1.1 Crear cuenta y proyecto

1. Ir a **https://supabase.com** → **Start for free**
2. Registrarse (gratis) → click en **New project**
3. Completar:
   - **Name**: `credit-card-tracker`
   - **Database Password**: una contraseña fuerte (guardala)
   - **Region**: `South America (São Paulo)` para menor latencia
4. Click **Create new project** → esperar ~2 minutos

### 1.2 Crear las tablas

1. En el panel, ir a **SQL Editor** → **New query**
2. Copiar y pegar el contenido completo del archivo `schema.sql`
3. Click **Run** (o Ctrl+Enter)
4. Verificar que no haya errores — debe mostrar "Success. No rows returned"

### 1.3 Configurar autenticación por email

1. Ir a **Authentication** → **Providers** → verificar que **Email** esté habilitado (viene por defecto)
2. Ir a **Authentication** → **Settings**:
   - **Confirm email**: dejarlo activado (los usuarios recibirán email de confirmación)
3. Ir a **Authentication** → **URL Configuration**:
   - **Site URL**: `http://localhost:5173` (para desarrollo local)
   - Más adelante cambiás esto a tu URL de producción

### 1.4 Obtener las credenciales

1. Ir a **Settings** (ícono engranaje) → **API**
2. Copiar estos dos valores:
   - **Project URL**: `https://xxxxxxxxx.supabase.co`
   - **anon / public key**: `eyJhbGci...` (cadena muy larga)

---

## Paso 2 — Instalar y correr localmente

### 2.1 Instalar Node.js (si no lo tenés)

- Descargar desde **https://nodejs.org** (versión 18 o superior)
- Verificar: abrir terminal → `node --version` → debe mostrar `v18.x.x` o mayor

### 2.2 Configurar variables de entorno

1. En la carpeta del proyecto, copiar el archivo `.env.example` y renombrarlo a `.env`:
   ```
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGci...TU_CLAVE_ANON
   ```
2. Reemplazar los valores con los que copiaste en el Paso 1.4

### 2.3 Instalar dependencias y correr

Abrir terminal en la carpeta del proyecto:
```bash
npm install
npm run dev
```

Abrir el navegador en: **http://localhost:5173**

---

## Paso 3 — Desplegar en producción

### Opción A: Netlify (recomendado — gratis)

**3A.1 — Build:**
```bash
npm run build
# Genera la carpeta dist/
```

**3A.2 — Subir a Netlify:**
1. Ir a **https://app.netlify.com** → registrarse gratis
2. Click en **Add new site** → **Deploy manually**
3. Arrastrar y soltar la carpeta `dist/` en el área de deploy
4. Netlify te da una URL como `https://nombre-aleatorio.netlify.app`

**3A.3 — Agregar variables de entorno:**
1. En tu sitio de Netlify: **Site configuration** → **Environment variables**
2. Agregar las dos variables:
   - `VITE_SUPABASE_URL` → tu URL de Supabase
   - `VITE_SUPABASE_ANON_KEY` → tu clave anon
3. Ir a **Deploys** → **Trigger deploy** → **Deploy site**

**3A.4 — Actualizar URL en Supabase:**
1. En Supabase: **Authentication** → **URL Configuration**
2. **Site URL**: `https://tu-app.netlify.app`
3. **Redirect URLs**: agregar `https://tu-app.netlify.app` y `https://tu-app.netlify.app/`

---

### Opción B: Vercel (también gratis)

1. Ir a **https://vercel.com** → conectar con GitHub
2. Importar el repositorio (o usar el CLI):
   ```bash
   npm install -g vercel
   vercel
   ```
3. En el dashboard de Vercel: **Settings** → **Environment Variables**
4. Agregar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
5. Redeploy automático

---

### Opción C: GitHub Pages (gratuito con repo público)

Agregar en `vite.config.js`:
```js
export default defineConfig({
  base: '/nombre-del-repo/',
  plugins: [react()],
})
```
Luego:
```bash
npm run build
# Subir dist/ a la branch gh-pages
```

---

## Estructura del proyecto

```
finanzas-web/
├── src/
│   ├── context/
│   │   ├── AuthContext.jsx      ← Manejo de sesión / login / registro
│   │   └── FinanceContext.jsx   ← Estado global de datos financieros
│   ├── lib/
│   │   ├── supabase.js          ← Cliente de Supabase
│   │   ├── database.js          ← Todas las operaciones de DB
│   │   └── categories.js        ← Categorías de gastos/ingresos
│   ├── pages/
│   │   ├── AuthPage.jsx         ← Login / Registro / Recuperar contraseña
│   │   ├── Dashboard.jsx        ← Pantalla principal con resumen
│   │   ├── Transactions.jsx     ← Lista completa de movimientos
│   │   ├── Savings.jsx          ← Objetivos de ahorro
│   │   ├── Credit.jsx           ← Gastos en tarjeta de crédito
│   │   └── ProfilePage.jsx      ← Perfil y configuración
│   ├── components/
│   │   ├── UI.jsx               ← Botones, Inputs, Cards, Modals, etc.
│   │   ├── TxModal.jsx          ← Modal para agregar/editar movimientos
│   │   └── TxRow.jsx            ← Fila de transacción
│   ├── App.jsx                  ← Router principal + sidebar + tab bar
│   ├── App.css                  ← Sistema de diseño completo
│   ├── index.css                ← Reset + variables CSS
│   └── main.jsx                 ← Entry point
├── schema.sql                   ← Script de base de datos
├── .env.example                 ← Plantilla de variables de entorno
├── index.html
├── vite.config.js
└── package.json
```

---

## Flujo de usuario

1. El usuario abre la app → ve la pantalla de **Login**
2. Si no tiene cuenta → click en **Crear cuenta** → completa nombre, email y contraseña
3. Supabase envía un **email de confirmación**
4. El usuario confirma el email → vuelve a la app → ingresa con sus credenciales
5. Accede al **Dashboard** con su información financiera personal
6. Los datos están disponibles desde cualquier dispositivo donde ingrese con su cuenta

---

## Solución de problemas comunes

**Error "Faltan variables de entorno":**
→ Verificar que `.env` existe (no `.env.example`) y tiene los valores correctos. Reiniciar `npm run dev`.

**"Email not confirmed" al intentar ingresar:**
→ El usuario debe hacer click en el link del email de confirmación. Revisar spam.
→ Para pruebas rápidas: en Supabase → Authentication → Settings → desactivar "Confirm email".

**La app no carga después del deploy:**
→ Verificar que las variables de entorno estén configuradas en Netlify/Vercel.
→ En Netlify: asegurarse de hacer "Trigger deploy" DESPUÉS de agregar las variables.

**Error de CORS o autenticación:**
→ Verificar que la URL del sitio esté agregada en Supabase → Authentication → URL Configuration.

## Migración v5 — Múltiples tarjetas de crédito

Si ya tenés la app desplegada, ejecutá el bloque **"MIGRACIÓN v5"** al final de `migration_v2.sql` en el SQL Editor de Supabase.

Esto agrega:
- Tabla `credit_cards` con nombre, descripción, día de cierre y vencimiento
- Columna `card_id` en `credit_expenses` y `credit_card_payments`
- Nueva constraint UNIQUE por tarjeta en los pagos (reemplaza la constraint por usuario)

> Los registros existentes quedarán con `card_id = NULL`. Podés asignarlos manualmente desde Supabase Table Editor si querés migrar datos históricos.
