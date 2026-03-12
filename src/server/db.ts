import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

// Prefer DIRECT_URL (session-mode pooler, port 5432) — works with pg Pool auth.
// Fall back to DATABASE_URL stripped of pgbouncer hint (transaction mode, port 6543).
const rawUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? ''
const connectionString = rawUrl.replace('?pgbouncer=true', '').replace('&pgbouncer=true', '')

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function createPrismaClient() {
  // Use a Pool with SSL enabled — Supabase requires SSL for all connections
  const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: false } })
  const adapter = new PrismaPg(pool)
  return new PrismaClient({ adapter })
}

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
