import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// Strip pgbouncer=true — it's a Prisma hint, not understood by the raw pg driver
const rawUrl = process.env.DATABASE_URL ?? ''
const connectionString = rawUrl.replace('?pgbouncer=true', '').replace('&pgbouncer=true', '')

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({ adapter })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
