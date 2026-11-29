import 'dotenv/config';
import argon2 from 'argon2';
import { authenticator } from 'otplib';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const workerPassword = 'Asha-Demo-Worker-2026!';
const adminPassword = 'Asha-Demo-Admin-2026!';
const newAdminTotpSecret = authenticator.generateSecret();

async function main() {
  const admin = await db.user.upsert({ where: { email: 'admin@demo.ashavaani.local' }, update: {}, create: { email: 'admin@demo.ashavaani.local', name: 'Demo Administrator', passwordHash: await argon2.hash(adminPassword, { type: argon2.argon2id }), role: 'ADMIN', status: 'ACTIVE', mfaEnabled: true, totpSecretEncrypted: newAdminTotpSecret } });
  const worker = await db.user.upsert({ where: { email: 'worker@demo.ashavaani.local' }, update: { emailVerified: true }, create: { email: 'worker@demo.ashavaani.local', name: 'Lakshmi Devi', passwordHash: await argon2.hash(workerPassword, { type: argon2.argon2id }), role: 'WORKER', status: 'ACTIVE', preferredLanguage: 'te-IN', emailVerified: true } });
  const facility = await db.healthFacility.upsert({ where: { id: 'demo-facility' }, update: {}, create: { id: 'demo-facility', name: 'Synthetic Primary Health Centre', type: 'PHC', district: 'Demo District' } });
  const household = await db.household.upsert({ where: { code: 'DEMO-HH-001' }, update: {}, create: { code: 'DEMO-HH-001', displayName: 'Synthetic Household One', village: 'Demo Village', workerId: worker.id, facilityId: facility.id } });
  await db.beneficiary.upsert({ where: { id: 'demo-beneficiary' }, update: {}, create: { id: 'demo-beneficiary', householdId: household.id, displayName: 'Synthetic Beneficiary', yearOfBirth: 1998 } });
  await db.followUpTask.deleteMany({ where: { assignedWorkerId: worker.id, title: 'Synthetic immunisation follow-up' } });
  await db.followUpTask.create({ data: { assignedWorkerId: worker.id, beneficiaryId: 'demo-beneficiary', title: 'Synthetic immunisation follow-up', dueDate: new Date(Date.now() + 86_400_000) } });
  console.log('\nSynthetic demo accounts (local seed output only)');
  console.log(`Worker: worker@demo.ashavaani.local / ${workerPassword}`);
  console.log(`Admin:  admin@demo.ashavaani.local / ${adminPassword}`);
  console.log(`Admin TOTP secret: ${admin.totpSecretEncrypted}`);
  console.log(`Admin TOTP URI: ${authenticator.keyuri(admin.email, 'AshaVaani Demo', admin.totpSecretEncrypted ?? '')}\n`);
}

main().finally(() => db.$disconnect());
