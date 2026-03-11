import { LeaveRequestForm } from '@/components/forms/LeaveRequestForm'

export default function LeaveRequestPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Request Leave</h1>
      <LeaveRequestForm />
    </div>
  )
}
