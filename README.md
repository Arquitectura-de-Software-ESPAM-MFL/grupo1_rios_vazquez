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

| Módulo | Responsabilidad | Estado |
|---|---|---|
| `auth` | Inicio de sesión (`POST /api/auth/login`), perfil autenticado (`GET /api/auth/me`), JWT y `JwtAuthGuard` | Implementado (registro pendiente) |
| `users` | Estructura base, entidad, DTOs y consulta por correo (`findByEmail`) para autenticación | En progreso (CRUD pendiente) |
| `goals` | Gestión de vacas/metas (`POST/GET/PATCH /api/goals`, `PATCH /api/goals/:id/close`) | Implementado |
| `friends` | Solicitudes de amistad, aceptar/rechazar y listar amigos (`GET/POST/PATCH /api/friends`) | Implementado |
| `contributions` | Registro, listado con progreso de meta y aprobación/rechazo de aportes (`POST/GET/PATCH /api/contributions`) | Implementado |
| `database` | Conexión a PostgreSQL, 4 migraciones (`users`, `goals`, `friendships`, `contributions`) y script `seed` | Implementado |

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
