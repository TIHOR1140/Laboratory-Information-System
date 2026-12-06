import { Printer } from 'lucide-react'

const money = (value) => `LKR ${Number(value || 0).toFixed(2)}`

const dateTime = (value) => {
  if (!value) return 'N/A'
  return new Intl.DateTimeFormat('en-LK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function PaymentReceipt({ invoice, onPrint }) {
  const payments = invoice.payments || []
  const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount_paid || 0), 0)
  const balance = Math.max(Number(invoice.net_amount || 0) - totalPaid, 0)
  const latestPayment = payments.at(-1)

  return (
    <div className="space-y-3">
      <style>{`
        @media print {
          html, body {
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            background: #fff !important;
          }
          body * { visibility: hidden !important; }
          #root {
            width: 100% !important;
            height: 0 !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          #printable-payment-receipt, #printable-payment-receipt * { visibility: visible !important; }
          #printable-payment-receipt {
            position: fixed !important;
            top: 0 !important;
            left: 50% !important;
            transform: translateX(-50%) !important;
            width: 80mm !important;
            max-width: 80mm !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 6mm !important;
            color: #000 !important;
            background: #fff !important;
            box-shadow: none !important;
            border: 0 !important;
          }
          @page { margin: 0; }
        }
      `}</style>

      <div
        id="printable-payment-receipt"
        className="mx-auto w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 text-slate-950 shadow-sm"
      >
        <header className="border-b border-dashed border-slate-300 pb-3 text-center">
          <p className="text-base font-extrabold tracking-wide">LIFE-CARE LABORATORY</p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.2em] text-slate-500">Official Payment Receipt</p>
        </header>

        <dl className="mt-3 space-y-1 text-[11px]">
          <div className="flex justify-between gap-3"><dt>Receipt / Invoice</dt><dd className="font-mono font-bold uppercase">{invoice.id?.slice(0, 8)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Patient</dt><dd className="text-right font-semibold">{invoice.patient_name}</dd></div>
          <div className="flex justify-between gap-3"><dt>Patient ID</dt><dd className="font-mono">{invoice.patient_code || 'N/A'}</dd></div>
          <div className="flex justify-between gap-3"><dt>Appointment</dt><dd className="text-right">{dateTime(invoice.appointment_date)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Printed</dt><dd className="text-right">{dateTime(new Date())}</dd></div>
        </dl>

        <div className="my-3 border-y border-dashed border-slate-300 py-2.5">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider">Tests</p>
          <div className="space-y-1.5 text-[11px]">
            {invoice.tests?.map((test) => (
              <div key={test.id || test.code} className="flex justify-between gap-3">
                <span>{test.name}</span>
                <span className="shrink-0 font-medium">{money(test.price)}</span>
              </div>
            ))}
          </div>
        </div>

        <dl className="space-y-1 text-[11px] tabular-nums">
          <div className="flex justify-between"><dt>Gross amount</dt><dd>{money(invoice.total_amount)}</dd></div>
          <div className="flex justify-between"><dt>Discount</dt><dd>{money(invoice.discount)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-1 font-bold"><dt>Net amount</dt><dd>{money(invoice.net_amount)}</dd></div>
          <div className="flex justify-between"><dt>Total paid</dt><dd>{money(totalPaid)}</dd></div>
          <div className="flex justify-between text-sm font-extrabold"><dt>Balance due</dt><dd>{money(balance)}</dd></div>
        </dl>

        {payments.length > 0 && (
          <div className="mt-3 border-t border-dashed border-slate-300 pt-2.5 text-[10px]">
            <p className="mb-1.5 font-bold uppercase tracking-wider">Payment history</p>
            {payments.map((payment) => (
              <div key={payment.id} className="mb-1 flex justify-between gap-2">
                <span>{dateTime(payment.collected_at)} · {payment.payment_method}</span>
                <span className="font-semibold">{money(payment.amount_paid)}</span>
              </div>
            ))}
            {latestPayment?.collected_by_name && (
              <p className="mt-2 text-slate-600">Collected by: {latestPayment.collected_by_name}</p>
            )}
          </div>
        )}

        <footer className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center">
          <p className="text-xs font-bold">{invoice.payment_status}</p>
          <p className="mt-1 text-[9px] text-slate-500">Thank you. Please retain this receipt for your records.</p>
        </footer>
      </div>

      {payments.length > 0 && (
        <button
          type="button"
          onClick={onPrint}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          Print Payment Receipt
        </button>
      )}
    </div>
  )
}
