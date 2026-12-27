import { randomBytes, scryptSync } from 'node:crypto';
import { AppDataSource } from '../data-source.js';

interface SeedUserRow {
  id: string;
  email: string;
}

/**
 * Hashes a plain-text password using Node's native scrypt with a random salt.
 */
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

/**
 * Inserts initial test users, goals, and friendships into PostgreSQL idempotently.
 */
async function runSeed(): Promise<void> {
  await AppDataSource.initialize();

  try {
    const passwordHash = hashPassword('12345678');

    const seedUsers = [
      {
        firstName: 'Geovanny',
        lastName: 'Prueba',
        email: 'correo@correo.com',
        role: 'user',
      },
      {
        firstName: 'Alex',
        lastName: 'Vázquez',
        email: 'alex@correo.com',
        role: 'user',
      },
    ];

    for (const user of seedUsers) {
      await AppDataSource.query(
        `
        INSERT INTO "users" (
          "first_name",
          "last_name",
          "email",
          "password_hash",
          "role",
          "auth_provider",
          "email_verified",
          "is_blocked"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT ("email") DO NOTHING;
        `,
        [
          user.firstName,
          user.lastName,
          user.email,
          passwordHash,
          user.role,
          'local',
          true,
          false,
        ],
      );
    }

    const users = await AppDataSource.query<SeedUserRow[]>(
      `SELECT "id", "email" FROM "users" ORDER BY "created_at" ASC LIMIT 2;`,
    );

    if (users.length < 2) {
      throw new Error('Expected at least 2 users in database to seed relations.');
    }

    const [firstUser, secondUser] = users;

    const sampleGoals = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        userId: firstUser.id,
        name: 'Regalo de cumpleaños',
        description: 'Vaca para comprar el regalo grupal de cumpleaños.',
        targetAmount: 150.0,
        currency: 'USD',
        deadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'open',
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        userId: firstUser.id,
        name: 'Paseo de fin de curso',
        description: 'Fondo compartido para transporte y alimentación del viaje.',
        targetAmount: 600.0,
        currency: 'USD',
        deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
        status: 'open',
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        userId: secondUser.id,
        name: 'Fiesta de la promo',
        description: 'Recaudación para local, música y decoración.',
        targetAmount: 450.0,
        currency: 'USD',
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: 'open',
      },
    ];

    for (const goal of sampleGoals) {
      await AppDataSource.query(
        `
        INSERT INTO "goals" (
          "id",
          "user_id",
          "name",
          "description",
          "target_amount",
          "currency",
          "deadline",
          "status"
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT ("id") DO NOTHING;
        `,
        [
          goal.id,
          goal.userId,
          goal.name,
          goal.description,
          goal.targetAmount,
          goal.currency,
          goal.deadline,
          goal.status,
        ],
      );
    }

    await AppDataSource.query(
      `
      INSERT INTO "friendships" ("sender_id", "receiver_id", "status")
      VALUES ($1, $2, 'accepted')
      ON CONFLICT ("sender_id", "receiver_id") DO NOTHING;
      `,
      [firstUser.id, secondUser.id],
    );

    console.log(
      `Seed completed: ${users.length} users (${firstUser.email}, ${secondUser.email}), ${sampleGoals.length} goals, and friendship ensured.`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

runSeed().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
