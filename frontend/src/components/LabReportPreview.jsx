
import { Fragment } from 'react'

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString('en-GB')
    : 'N/A'
}

function ReportField({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
        {label}
      </p>
      <p className="mt-1 break-words text-xs font-semibold text-[#103550]">
        {value ?? 'N/A'}
      </p>
    </div>
  )
}

export default function LabReportPreview({
  appointment,
  results = [],
  showSignature = false,
  printId = 'printable-report-content',
}) {
  if (!appointment) return null

  return (
    <div
      id={printId}
      className="w-full overflow-hidden rounded-lg bg-white text-[#103550] font-sans print:rounded-none"
      style={{ colorScheme: 'light' }}
    >
      {/* Laboratory branding */}
      <div className="space-y-5 p-4 sm:p-6">
        <div className="border-b-2 border-slate-900 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <img
              src="/lab-logo.png"
              alt="Life Care Laboratories Logo"
              className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20"
            />
            <div className="flex-1">
              <h2 className="text-xl font-extrabold tracking-wide text-[#103550] sm:text-2xl font-serif">
                LIFE-CARE LABORATORIES
              </h2>
              <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] font-semibold text-slate-700">
                <p>Tel: 072 96 34 749 / 077 55 22 196</p>
                <p>Email: lifecarelaboratories@gmail.com</p>
                <p>NO: 110/A/1, Horana Rd, Polgasowita</p>
                <p>Web: www.lifecarelab.lk</p>
              </div>
            </div>
          </div>
          <p className="mt-2 text-right text-[11px] font-extrabold uppercase tracking-wider text-[#DC2626]">
            CONFIDENTIAL LABORATORY REPORT
          </p>
        </div>

        {/* Report title */}
        <h3 className="text-base font-bold text-[#103550] sm:text-lg">
          LABORATORY DIAGNOSTIC REPORT
        </h3>

        {/* Patient information */}
        <div className="grid grid-cols-2 gap-5 rounded-lg bg-[#F0F7FA] p-4">

          <div className="space-y-3">
            <ReportField
              label="Patient Name"
              value={appointment.patient_name || 'Patient'}
            />

            <ReportField
              label="Appointment"
              value={formatDate(appointment.appointment_date)}
            />

            <ReportField
              label="Sample Barcode"
              value={appointment.barcode}
            />
          </div>

          <div className="space-y-3">
            <ReportField
              label="Report Code"
              value={String(appointment.id || 'N/A')
                .slice(0, 8)
                .toUpperCase()}
            />

            <ReportField
              label="Status"
              value={appointment.status || 'N/A'}
            />

            <ReportField
              label="Last Updated"
              value={formatDate(appointment.updated_at)}
            />
          </div>

        </div>

        {/* Diagnostic results */}
        <div>
          <h4 className="mb-3 text-sm font-bold text-[#103550]">
            DIAGNOSTIC RESULTS
          </h4>

          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse text-left text-xs">

              <thead className="bg-[#008B8B] text-white">
                <tr>
                  <th className="w-[38%] p-2 font-semibold">
                    Test Parameter
                  </th>

                  <th className="w-[19%] p-2 font-semibold">
                    Result
                  </th>

                  <th className="w-[28%] p-2 font-semibold">
                    Reference Range
                  </th>

                  <th className="w-[15%] p-2 font-semibold">
                    Unit
                  </th>
                </tr>
              </thead>

              <tbody>
                {results.map((result, index) => {
                  const newGroup =
                    index === 0 ||
                    result.test_name !== results[index - 1].test_name

                  return (
                    <Fragment key={result.id ?? index}>

                      {newGroup && (
                        <tr className="bg-[#E0F2F1]">
                          <td
                            colSpan={4}
                            className="p-2 font-bold text-[#103550]"
                          >
                            {result.test_name}
                            {result.test_code
                              ? ` (${result.test_code})`
                              : ''}
                          </td>
                        </tr>
                      )}

                      <tr className="border-b border-[#DCE5EB] bg-[#F8FAFC]">

                        <td className="break-words p-2.5">
                          {result.parameter_name ||
                            result.test_name ||
                            'N/A'}
                        </td>

                        <td
                          className={`break-words p-2.5 font-semibold ${
                            result.is_normal === false
                              ? 'text-[#DC2626]'
                              : 'text-[#103550]'
                          }`}
                        >
                          {result.result_value ?? 'N/A'}
                        </td>

                        <td className="break-words p-2.5">
                          {result.reference_range ?? 'N/A'}
                        </td>

                        <td className="break-words p-2.5">
                          {result.unit ?? 'N/A'}
                        </td>

                      </tr>

                    </Fragment>
                  )
                })}

                {results.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-5 text-center text-[#64748B]"
                    >
                      No diagnostic results available.
                    </td>
                  </tr>
                )}
              </tbody>

            </table>
          </div>
        </div>

        {/* Authorization section */}
        <div className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b-2 border-slate-900 pb-4">
            <div className="text-[10px] text-slate-600 space-y-1">
              <p className="font-bold text-[#103550] uppercase tracking-wider">Quality Assurance</p>
              <p>BIOLABO Internal Quality Control &bull; RIQAS External Quality Assessment</p>
              <p className="font-mono text-[11px] text-[#103550]">
                Barcode: {appointment.barcode || 'N/A'}
              </p>
            </div>

            <div className="text-center sm:min-w-[230px]">
              <div className="h-12 flex items-end justify-center pb-1">
                {showSignature ? (
                  <span className="inline-block rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Digitally Signed in Official PDF
                  </span>
                ) : (
                  <span className="text-[10px] italic text-slate-400">
                    [ Blank for physical signature ]
                  </span>
                )}
              </div>
              <div className="border-t-2 border-dotted border-slate-700 pt-1">
                <p className="text-[11px] font-extrabold tracking-wide text-[#103550]">
                  MEDICAL LABORATORY SCIENTIST
                </p>
              </div>
            </div>
          </div>

          {/* 3-Column Staff Credentials Footer */}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-[9.5px] leading-snug text-slate-800 font-semibold">
            <div>
              <p className="font-bold">M.K.K. Jayarathna</p>
              <p>Medical Laboratory Scientist</p>
              <p>B.Sc(Hons) in MLS</p>
              <p>University of Ruhuna</p>
              <p>SLMC Reg No : 4229</p>
            </div>
            <div>
              <p className="font-bold">R.M.P.S. Rajakaruna</p>
              <p>Medical Laboratory Scientist</p>
              <p>B.Sc(Hons) in MLS</p>
              <p>University of Ruhuna</p>
              <p>MBA in Health Service(MSU-MY)</p>
              <p>SLMC Reg No : 3862</p>
            </div>
            <div>
              <p className="font-bold">A.H.C. Awishka</p>
              <p>Medical Laboratory Scientist</p>
              <p>B.Sc(Hons) in MLS</p>
              <p>University of Ruhuna</p>
              <p>SLMC Reg No : 3997</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
