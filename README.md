# LaVaca API — Grupo 1

Backend de la aplicación **LaVaca** desarrollado con **NestJS** y **PostgreSQL** para la asignatura *Arquitectura de Software y Patrones* (ESPAM MFL).

## Integrantes (Grupo 1)

- **Geovanny Ríos**
- **Alex Vázquez**

## Arquitectura y Stack

- **Framework:** NestJS 12 (TypeScript, ESM)
- **Arquitectura:** Monolito modular (`src/modules/` con separación por capas: `controller`, `service`, `repository`, `dto`, `entities`, `guards` y `schemas`)
- **Persistencia:** **PostgreSQL** con **TypeORM** (9 migraciones y seed en `src/database/`)
- **Autenticación y Validación:** JWT (`@nestjs/jwt`) y esquemas **Zod** con `StandardSchemaValidationPipe`
- **Servicios transversales (`src/common/`):**
  - `AllExceptionsFilter`: manejo global de errores con respuestas consistentes en español (sin filtrar detalles internos)
  - `MailService`: envío de correos SMTP (Nodemailer) con plantillas HTML cacheadas y escape automático
  - `ImageProcessingService`: validación (tipo MIME, peso máx. 5 MB y magic bytes) y generación de variantes WebP (`normal` y `thumbnail`) con `sharp`
- **Prefijo global de API:** `/api` (archivos estáticos subidos servidos en `/uploads/`)

## Módulos y endpoints

| Módulo / Área | Endpoints / Responsabilidad principal | Responsable | PR / Rama |
|---|---|---|---|
| `database` | Conexión a PostgreSQL, 9 migraciones (`users`, `goals`, `friendships`, `contributions`, `notifications`, `goal_members`, `password_reset_tokens` y columnas de tokens en `users`) y `seed` | **Geovanny Ríos** | `#3`, `#17`, `#23`, `#38`, `#40`, `#41` *(migración `notifications` en `#34` por **Alex Vázquez**)* |
| `common` | CORS (`cors.config.ts`), filtro global `AllExceptionsFilter`, `MailService` (SMTP + plantillas HTML) e `ImageProcessingService` (Sharp/WebP) | **Geovanny Ríos** | `#29`, `#31`, `#39`, `#41` |
| `auth` (base, login y JWT) | Estructura base, `POST /api/auth/login`, `GET /api/auth/me`, JWT y `JwtAuthGuard` | **Geovanny Ríos** | `#9`, `#12` |
| `auth` (registro) | `POST /api/auth/register` | **Alex Vázquez** | `#35` |
| `auth` (reset password) | `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` | **Geovanny Ríos** | `#40` |
| `auth` (verificación) | `POST /api/auth/verify-email`, `POST /api/auth/resend-verification` y verificación obligatoria antes de `login` | **Geovanny Ríos** | `#41`, `feat/require-email-verification` |
| `users` (CRUD) | Estructura base, repositorio, servicio y endpoints `GET /api/users/me`, `GET /api/users/:id`, `POST /api/users`, `PATCH /api/users/:id` | **Alex Vázquez** | `#32`, `#33` |
| `users` (avatar) | `POST /api/users/me/avatar` | **Geovanny Ríos** | `#39` |
| `users` (contraseña) | `PATCH /api/users/me/password` | **Geovanny Ríos** | `feat/change-password` |
| `goals` | `POST /api/goals`, `POST /api/goals/join`, `GET /api/goals`, `GET /api/goals/:id`, `GET /api/goals/:id/members`, `PATCH /api/goals/:id`, `PATCH /api/goals/:id/close` (incluye `inviteCode`, `goal_members` y `emoji`) | **Geovanny Ríos** | `#5`, `#20`, `#38` |
| `friends` | `GET /api/friends`, `GET /api/friends/requests`, `POST /api/friends/request`, `PATCH /api/friends/requests/:id` | **Geovanny Ríos** | `#7`, `#22` |
| `contributions` | `POST /api/contributions`, `GET /api/contributions/goal/:goalId`, `PATCH /api/contributions/:id/approve`, `PATCH /api/contributions/:id/reject` | **Geovanny Ríos** | `#23` |
| `notifications` | `GET /api/notifications`, `POST /api/notifications`, `PATCH /api/notifications/:id/read` | **Alex Vázquez** | `#34` |
| `admin` | `PATCH /api/admin/users/:id/block`, `GET /api/admin/metrics` (requiere rol `admin`) | **Alex Vázquez** | `#36` |
| `reports` | `GET /api/reports/monthly-goals`, `GET /api/reports/top-contributor` | **Alex Vázquez** | `#37` |
| `i18n` / limpieza | Mensajes de usuario en español y eliminación de DTOs/archivos huérfanos | **Geovanny Ríos** | `fix/spanish-user-messages`, `feat/require-email-verification` |

### Notas de autenticación

- **Registro y verificación de correo:** `POST /api/auth/register` crea la cuenta con `emailVerified: false`, envía un enlace de confirmación (un solo uso, expira en 24 horas) y **no devuelve JWT**. El usuario debe confirmar su correo antes de iniciar sesión en `POST /api/auth/login` (de lo contrario responde `403`).
- **Reenvío de confirmación:** si el enlace expiró o es inválido, `verify-email` responde `400` sin eliminar la cuenta; el cliente puede solicitar un nuevo enlace con `POST /api/auth/resend-verification`.
- **Restablecimiento de contraseña:** `POST /api/auth/forgot-password` genera un token SHA-256 hasheado en BD de **un solo uso** con expiración de **30 minutos**.
- **Cierre de sesión:** al usar JWT sin estado (*stateless*), el logout se realiza en el cliente eliminando el token almacenado.

## Requisitos previos

- **Node.js** 22+ y **npm**
- **PostgreSQL** en ejecución
- Servidor SMTP (por ejemplo **Mailtrap** para desarrollo) para envío de correos de verificación y recuperación de contraseña

## Configuración y ejecución

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y completa los valores:
   ```bash
   cp .env.example .env
   ```

   Variables requeridas y opcionales:
   | Variable | Descripción | Valor por defecto |
   |---|---|---|
   | `PORT` | Puerto HTTP del servidor | `3000` |
   | `DB_HOST` | Host de PostgreSQL | `localhost` |
   | `DB_PORT` | Puerto de PostgreSQL | `5432` |
   | `DB_USER` | Usuario de PostgreSQL | — |
   | `DB_PASSWORD` | Contraseña de PostgreSQL | — |
   | `DB_NAME` | Nombre de la base de datos | — |
   | `JWT_SECRET` | Clave secreta para firmar tokens JWT (**obligatoria**) | — |
   | `JWT_EXPIRES_IN` | Duración del JWT (ej. `1d`, `1h`) | `1d` |
   | `CORS_ORIGIN` | Orígenes permitidos separados por coma (o `*`) | `http://localhost:5173` |
   | `APP_URL` | URL base del frontend usada en enlaces de correo | `http://localhost:5173` |
   | `SMTP_HOST` | Host del servidor SMTP (**obligatoria**) | — |
   | `SMTP_PORT` | Puerto del servidor SMTP | `2525` |
   | `SMTP_SECURE` | Usar TLS (`true` / `false`) | `true` si puerto `465` |
   | `SMTP_USER` | Usuario SMTP (**obligatoria**) | — |
   | `SMTP_PASS` | Contraseña SMTP (**obligatoria**) | — |
   | `MAIL_FROM` | Remitente de los correos (**obligatoria**) | — |

3. **Ejecutar migraciones y seed:**
   ```bash
   npm run migration:run
   npm run seed
   ```

4. **Iniciar en desarrollo:**
   ```bash
   npm run start:dev
   ```
   *(El proyecto usa `npm run start:dev`, no `npm run dev`.)*

   La API quedará disponible en `http://localhost:3000/api`.

## Scripts útiles

```bash
npm run start:dev         # Iniciar en modo desarrollo con watch
npm run start             # Iniciar sin watch
npm run start:debug       # Iniciar en modo debug con watch
npm run start:prod        # Ejecutar build compilado (node dist/main)
npm run build             # Compilar el proyecto
npm run format            # Formatear código con Prettier
npm run lint              # Verificar reglas de lint (oxlint)
npm run test              # Ejecutar pruebas unitarias (vitest)
npm run test:watch        # Pruebas unitarias en modo watch
npm run test:cov          # Cobertura de pruebas unitarias
npm run test:e2e          # Pruebas de integración (e2e)
npm run migration:run     # Compilar y aplicar migraciones pendientes
npm run migration:revert  # Compilar y revertir la última migración
npm run migration:show    # Compilar y mostrar estado de migraciones
npm run seed              # Compilar y cargar datos iniciales
```
