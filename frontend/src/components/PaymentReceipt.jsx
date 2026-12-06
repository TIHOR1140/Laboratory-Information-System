import { Printer } from 'lucide-react'

const money = (value) => `LKR ${Number(value || 0).toFixed(2)}`

const dateTime = (value) => {
  if (!value) return 'N/A'
  return new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function ReceiptField({ label, value, mono = false }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className={`mt-1 break-words text-xs font-semibold text-[#103550] ${mono ? 'font-mono' : ''}`}>
        {value || 'N/A'}
      </p>
    </div>
  )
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
            width: 100% !important; height: 0 !important; min-height: 0 !important;
            margin: 0 !important; padding: 0 !important; overflow: visible !important; background: #fff !important;
            -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
          }
          body *:not(:has(#printable-payment-receipt)):not(#printable-payment-receipt):not(#printable-payment-receipt *) {
            display: none !important;
          }
          body *:has(#printable-payment-receipt) {
            height: 0 !important; min-height: 0 !important; margin: 0 !important;
            padding: 0 !important; overflow: visible !important; position: static !important;
          }
          #printable-payment-receipt {
            position: absolute !important; top: 0 !important; left: 50% !important;
            transform: translateX(-50%) !important; box-sizing: border-box !important;
            width: 210mm !important; max-width: 210mm !important; min-height: 0 !important;
            margin: 0 !important; padding: 10mm 14mm !important; color: #103550 !important;
            background: #fff !important; box-shadow: none !important; border: 0 !important; border-radius: 0 !important;
          }
          @page { size: A4 portrait; margin: 0; }
        }
      `}</style>

      <div
        id="printable-payment-receipt"
        className="mx-auto w-full max-w-4xl overflow-hidden rounded-lg border border-slate-200 bg-white p-4 font-sans text-[#103550] shadow-sm sm:p-6"
        style={{ colorScheme: 'light' }}
      >
        <header className="border-b-2 border-slate-900 pb-3">
          <div className="flex items-center gap-4">
            <img src="/lab-logo.png" alt="Life Care Laboratories Logo" className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-xl font-extrabold tracking-wide text-[#103550] sm:text-2xl">LIFE-CARE LABORATORIES</h2>
              <div className="mt-1.5 grid grid-cols-1 gap-1 text-[10px] font-semibold text-slate-700 sm:grid-cols-2 sm:text-[11px]">
                <p>Tel: 072 96 34 749 / 077 55 22 196</p>
                <p>Email: lifecarelaboratories@gmail.com</p>
                <p>NO: 110/A/1, Horana Rd, Polgasowita</p>
                <p>Web: www.lifecarelab.lk</p>
              </div>
            </div>
          </div>
          <p className="mt-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-[#DC2626]">Official Payment Receipt</p>
        </header>

        <h3 className="my-4 text-base font-bold text-[#103550] sm:text-lg">LABORATORY PAYMENT RECEIPT</h3>

        <section className="grid grid-cols-2 gap-5 rounded-lg bg-[#F0F7FA] p-4">
          <div className="space-y-3">
            <ReceiptField label="Patient Name" value={invoice.patient_name} />
            <ReceiptField label="Patient ID" value={invoice.patient_code} mono />
            <ReceiptField label="Appointment" value={dateTime(invoice.appointment_date)} />
          </div>
          <div className="space-y-3">
            <ReceiptField label="Receipt / Invoice Code" value={invoice.id?.slice(0, 8).toUpperCase()} mono />
            <ReceiptField label="Payment Status" value={invoice.payment_status} />
            <ReceiptField label="Issued On" value={dateTime(new Date())} />
          </div>
        </section>

        <section className="mt-4">
          <h4 className="mb-3 text-sm font-bold text-[#103550]">BILLED LABORATORY SERVICES</h4>
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="bg-[#008B8B] text-white">
              <tr>
                <th className="w-[18%] p-2.5 font-semibold">Test Code</th>
                <th className="w-[57%] p-2.5 font-semibold">Laboratory Test</th>
                <th className="w-[25%] p-2.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.tests?.map((test) => (
                <tr key={test.id || test.code} className="border-b border-[#DCE5EB] bg-[#F8FAFC]">
                  <td className="break-words p-2.5 font-mono text-[11px]">{test.code || 'N/A'}</td>
                  <td className="break-words p-2.5 font-semibold">{test.name}</td>
                  <td className="p-2.5 text-right font-semibold tabular-nums">{money(test.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="mt-4 ml-auto w-full max-w-sm rounded-lg border border-[#DCE5EB] bg-[#F8FAFC] p-3 text-xs tabular-nums">
          <div className="flex justify-between py-1"><span>Gross amount</span><strong>{money(invoice.total_amount)}</strong></div>
          <div className="flex justify-between py-1"><span>Discount</span><strong>{money(invoice.discount)}</strong></div>
          <div className="mt-1 flex justify-between border-t border-slate-300 py-2 text-sm"><span className="font-bold">Net amount</span><strong>{money(invoice.net_amount)}</strong></div>
          <div className="flex justify-between py-1 text-emerald-700"><span>Total paid</span><strong>{money(totalPaid)}</strong></div>
          <div className="mt-1 flex justify-between border-t-2 border-[#103550] pt-2 text-base"><span className="font-extrabold">Balance due</span><strong>{money(balance)}</strong></div>
        </div>

        <section className="mt-4">
          <h4 className="mb-3 text-sm font-bold text-[#103550]">PAYMENT HISTORY</h4>
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#E0F2F1] text-[#103550]">
              <tr>
                <th className="p-2.5 font-bold">Date &amp; Time</th>
                <th className="p-2.5 font-bold">Method</th>
                <th className="p-2.5 font-bold">Collected By</th>
                <th className="p-2.5 text-right font-bold">Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b border-[#DCE5EB]">
                  <td className="p-2.5">{dateTime(payment.collected_at)}</td>
                  <td className="p-2.5 font-semibold">{payment.payment_method}</td>
                  <td className="p-2.5">{payment.collected_by_name || 'Authorized Staff'}</td>
                  <td className="p-2.5 text-right font-semibold tabular-nums">{money(payment.amount_paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <footer className="mt-6 border-t-2 border-slate-900 pt-3">
          <div className="flex items-end justify-between gap-8">
            <div className="text-[10px] leading-relaxed text-slate-600">
              <p className="font-bold uppercase tracking-wider text-[#103550]">Payment Confirmation</p>
              <p>This receipt confirms the payment recorded against the invoice above.</p>
              <p className="mt-1 font-mono text-[#103550]">Invoice: {invoice.id?.toUpperCase()}</p>
            </div>
            <div className="min-w-[220px] text-center">
              <div className="h-10" />
              <div className="border-t-2 border-dotted border-slate-700 pt-1">
                <p className="text-[11px] font-extrabold tracking-wide text-[#103550]">AUTHORIZED CASHIER</p>
                <p className="text-[10px] text-slate-500">{latestPayment?.collected_by_name || 'Life-Care Laboratories'}</p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-[10px] text-slate-500">Thank you for choosing Life-Care Laboratories. Please retain this receipt for your records.</p>
        </footer>
      </div>

      {payments.length > 0 && (
        <button type="button" onClick={onPrint} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800">
          <Printer className="h-4 w-4" />
          Print A4 Payment Receipt
        </button>
      )}
    </div>
  )
}
