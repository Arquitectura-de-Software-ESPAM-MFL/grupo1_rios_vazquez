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
| `auth` | Inicio de sesión (`POST /auth/login`), perfil autenticado (`GET /auth/me`), JWT y `JwtAuthGuard` | Implementado |
| `users` | Estructura base, entidad, DTOs y consulta por correo (`findByEmail`) para autenticación | En progreso (CRUD pendiente) |
| `goals` | Estructura base del módulo de vacas/metas (`controller`, `service`, `repository`, `entity`, DTOs) | Estructura base |
| `friends` | Estructura base del módulo de amigos y solicitudes (`controller`, `service`, `repository`, `entity`, DTOs) | Estructura base |
| `database` | Conexión a PostgreSQL, migración inicial de `users` y script `seed` | Implementado |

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
