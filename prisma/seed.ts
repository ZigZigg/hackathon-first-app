import { config } from 'dotenv'
import path from 'path'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

config({ path: path.resolve(__dirname, '../.env.local') })
config({ path: path.resolve(__dirname, '../.env') })

// Use DIRECT_URL for seeding (bypasses PgBouncer; DATABASE_URL uses pooler port which blocks DDL/auth)
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? ''
const adapter = new PrismaPg({ connectionString })
const db = new PrismaClient({ adapter })

async function main() {
  // Create demo users
  const admin = await db.user.upsert({
    where: { email: 'admin@company.com' },
    update: {},
    create: {
      email: 'admin@company.com',
      name: 'Sarah Chen',
      role: 'ADMIN',
      departmentId: 'engineering',
      leaveBalance: 20,
    },
  })

  const manager = await db.user.upsert({
    where: { email: 'manager@company.com' },
    update: {},
    create: {
      email: 'manager@company.com',
      name: 'James Rivera',
      role: 'MEMBER',
      departmentId: 'engineering',
      managerId: admin.id,
      leaveBalance: 18,
    },
  })

  const employee = await db.user.upsert({
    where: { email: 'employee@company.com' },
    update: {},
    create: {
      email: 'employee@company.com',
      name: 'Priya Patel',
      role: 'VIEWER',
      departmentId: 'engineering',
      managerId: manager.id,
      leaveBalance: 15,
    },
  })

  const employee2 = await db.user.upsert({
    where: { email: 'employee2@company.com' },
    update: {},
    create: {
      email: 'employee2@company.com',
      name: 'Marcus Johnson',
      role: 'VIEWER',
      departmentId: 'engineering',
      managerId: manager.id,
      leaveBalance: 20,
    },
  })

  // Create leave types
  const annual = await db.leaveType.upsert({
    where: { name: 'Annual Leave' },
    update: {},
    create: { name: 'Annual Leave', maxDaysYear: 20 },
  })

  await db.leaveType.upsert({
    where: { name: 'Sick Leave' },
    update: {},
    create: { name: 'Sick Leave', maxDaysYear: 10 },
  })

  await db.leaveType.upsert({
    where: { name: 'Personal Leave' },
    update: {},
    create: { name: 'Personal Leave', maxDaysYear: 5 },
  })

  // Create a sample leave request
  await db.leaveRequest.create({
    data: {
      userId: employee.id,
      leaveTypeId: annual.id,
      startDate: new Date('2026-03-20'),
      endDate: new Date('2026-03-24'),
      days: 5,
      status: 'PENDING',
      managerId: manager.id,
      reason: 'Family vacation',
    },
  })

  // Create onboarding tasks for employee2 (new hire)
  await db.onboardingTask.createMany({
    data: [
      { assigneeId: employee2.id, title: 'Complete IT setup and receive laptop', status: 'DONE' },
      { assigneeId: employee2.id, title: 'Read company handbook', status: 'DONE' },
      {
        assigneeId: employee2.id,
        title: 'Schedule 1:1 with manager',
        dueDate: new Date('2026-03-15'),
        status: 'PENDING',
      },
      {
        assigneeId: employee2.id,
        title: 'Complete HR onboarding forms',
        dueDate: new Date('2026-03-18'),
        status: 'PENDING',
      },
      {
        assigneeId: employee2.id,
        title: 'Meet the engineering team',
        dueDate: new Date('2026-03-20'),
        status: 'PENDING',
      },
    ],
  })

  // Create a review cycle
  const cycle = await db.reviewCycle.create({
    data: {
      title: 'Q1 2026 Performance Review',
      startDate: new Date('2026-03-01'),
      endDate: new Date('2026-03-31'),
      status: 'ACTIVE',
    },
  })

  // Create a review entry
  await db.reviewEntry.create({
    data: {
      cycleId: cycle.id,
      revieweeId: employee.id,
      reviewerId: manager.id,
      ratings: { performance: 4, collaboration: 5, growth: 4 },
      status: 'SUBMITTED',
      aiSummary:
        'Priya consistently delivers high-quality work and demonstrates strong technical skills. Her collaboration with cross-functional teams has been exemplary, earning praise from colleagues. She shows clear growth potential and has taken on additional responsibilities beyond her core role.',
    },
  })

  console.log('Seed complete. Demo accounts:')
  console.log('  admin@company.com    (ADMIN — Sarah Chen)')
  console.log('  manager@company.com  (MEMBER — James Rivera)')
  console.log('  employee@company.com (VIEWER — Priya Patel)')
  console.log('  employee2@company.com (VIEWER — Marcus Johnson, new hire)')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
