# LaVaca API — Grupo 1

Backend de la aplicación **LaVaca** desarrollado con **NestJS** y **PostgreSQL** para la asignatura *Arquitectura de Software y Patrones* (ESPAM MFL).

## Integrantes (Grupo 1)

- **Geovanny Ríos**
- **Alex Vázquez**

## Arquitectura y Modalidad

- **Framework:** NestJS (TypeScript, ESM)
- **Arquitectura:** Monolito modular (módulos independientes bajo `src/modules/` con separación por capas: `controller`, `service`, `repository`, `dto`, `entities` y `schemas`)
- **Persistencia:** Base de datos relacional **PostgreSQL** con **TypeORM** (migraciones y seed en `src/database/`)
- **Autenticación y Validación:** JWT (`@nestjs/jwt`) y esquemas con **Zod**

## Módulos trabajados

| Módulo | Responsabilidad | Responsable | Estado |
|---|---|---|---|
| `database` | Conexión a PostgreSQL, 4 migraciones (`users`, `goals`, `friendships`, `contributions`) y script `seed` | **Geovanny Ríos** | Implementado |
| `auth` | Inicio de sesión (`POST /api/auth/login`), perfil (`GET /api/auth/me`), JWT y `JwtAuthGuard` | **Geovanny Ríos** | Implementado |
| `auth` (registro) | Registro de nuevos usuarios (`POST /api/auth/register`) | **Alex Vázquez** | Asignado (`#24`) |
| `goals` | Gestión de vacas/metas (`POST/GET/PATCH /api/goals`, `PATCH /api/goals/:id/close`) | **Geovanny Ríos** | Implementado |
| `friends` | Solicitudes de amistad, aceptar/rechazar y listar amigos (`GET/POST/PATCH /api/friends`) | **Geovanny Ríos** | Implementado |
| `contributions` | Registro, listado con progreso de meta y aprobación/rechazo de aportes (`POST/GET/PATCH /api/contributions`) | **Geovanny Ríos** | Implementado |
| `users` | Estructura base, repositorio, servicios y endpoints CRUD | **Alex Vázquez** | Estructura base / En progreso (`#10`, `#13`) |
| `notifications` | Migración, envío, listado y lectura de notificaciones | **Alex Vázquez** | Asignado (`#25`) |
| `admin` | Bloqueo de usuarios y métricas generales por módulo | **Alex Vázquez** | Asignado (`#26`) |
| `reports` | Reportes de metas del mes y usuario que más aporta | **Alex Vázquez** | Asignado (`#27`) |

## Configuración y ejecución

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar variables de entorno:**
   Copiar `.env.example` a `.env` y completar las credenciales de PostgreSQL (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) y `JWT_SECRET`.

3. **Ejecutar migraciones y seed:**
   ```bash
   npm run migration:run
   npm run seed
   ```

4. **Iniciar en desarrollo:**
   ```bash
   npm run start:dev
   ```

## Scripts útiles

```bash
npm run build      # Compilar el proyecto
npm run lint       # Verificar reglas de lint (oxlint)
npm run test       # Ejecutar pruebas unitarias (vitest)
```
