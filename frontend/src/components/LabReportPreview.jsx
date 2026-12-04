
import { Fragment, useEffect, useState } from 'react'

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
  const [hasSignature, setHasSignature] = useState(false)
  const [hasSeal, setHasSeal] = useState(false)

  useEffect(() => {
    let cancelled = false

    if (!showSignature) {
      return () => {
        cancelled = true
      }
    }

    const loadAsset = (src, setter) => {
      const img = new Image()
      img.src = src
      img
        .decode()
        .then(() => {
          if (!cancelled) setter(true)
        })
        .catch(() => {
          if (!cancelled) setter(false)
        })
    }

    loadAsset('/lab-signature.png', setHasSignature)
    loadAsset('/lab-seal.png', setHasSeal)

    return () => {
      cancelled = true
    }
  }, [showSignature])

  if (!appointment) return null

  return (
    <div
      id={printId}
      className="w-full overflow-hidden rounded-lg bg-white text-[#103550] font-sans print:rounded-none"
      style={{ colorScheme: 'light' }}
    >
      {/* Top navy bar */}
      <div className="h-2 bg-[#103550]" />

      <div className="space-y-5 p-4 sm:p-6">

        {/* Laboratory branding */}
        <div className="flex items-center gap-4 border-b-2 border-[#008B8B] pb-5">
          <img
            src="/lab-logo.png"
            alt="Life Care Laboratory Logo"
            className="h-20 w-24 shrink-0 object-contain sm:h-24 sm:w-32"
          />

          <div>
            <h2 className="text-lg font-bold text-[#103550] sm:text-2xl">
              LIFE CARE LABORATORY
            </h2>

            <p className="mt-1 text-xs font-medium text-[#008B8B]">
              Medical Diagnostics &amp; Laboratory Services
            </p>

            <p className="mt-1 text-[11px] text-[#64748B]">
              Laboratory Information System
            </p>
          </div>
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
        <div className="pt-4">

          <h4 className="border-b border-[#008B8B] pb-2 text-sm font-bold text-[#103550]">
            AUTHORIZATION &amp; CERTIFICATION
          </h4>

          <div className="mt-4 grid grid-cols-2 gap-4">

            {/* Signature area */}
            <div>
              {showSignature ? (
                <>
                  <div className="relative w-full max-w-[240px] aspect-[80/37]">
                    {hasSignature ? (
                      <img
                        src="/lab-signature.png"
                        alt="Medical Officer Signature"
                        className="absolute left-0 top-[5.405%] w-full h-[81.081%] object-contain object-left-top"
                        onError={() => setHasSignature(false)}
                      />
                    ) : (
                      <div className="flex h-full items-end pb-2 pr-20">
                        <div className="border-b border-[#008B8B] pb-1">
                          <p className="font-serif text-base italic font-semibold text-[#103550]">
                            Digitally Authorized
                          </p>
                          <p className="text-[10px] font-medium uppercase tracking-wider text-[#008B8B]">
                            Electronic Verification
                          </p>
                        </div>
                      </div>
                    )}

                    {hasSeal && (
                      <img
                        src="/lab-seal.png"
                        alt="Laboratory Seal"
                        className="absolute left-[36%] top-0 w-[43.75%] h-[94.595%] object-contain object-left-top"
                        onError={() => setHasSeal(false)}
                      />
                    )}
                  </div>

                  <p className="mt-2 text-xs font-bold text-[#103550]">
                    Medical Officer
                  </p>
                  <p className="mt-1 text-[10px] text-[#64748B]">
                    Head of Diagnostic Pathology
                  </p>
                </>
              ) : (
                <>
                  <div className="w-full max-w-[240px] aspect-[80/37]" />
                  <div className="w-full max-w-[220px] border-t border-[#64748B]" />
                  <p className="mt-1 text-[10px] text-[#64748B]">
                    Signature
                  </p>
                  <p className="mt-2 text-xs font-bold text-[#103550]">
                    Medical Officer
                  </p>
                </>
              )}
            </div>



            {/* Barcode reference */}
            <div className="pt-5">
              <p className="text-[10px] font-bold text-[#64748B]">
                Barcode reference:
              </p>

              <p className="mt-2 break-all font-mono text-xs text-[#103550]">
                {appointment.barcode || 'N/A'}
              </p>
            </div>

          </div>
        </div>

      </div>

      {/* Report footer */}
      <div className="bg-[#103550] px-5 py-3 text-white">

        <p className="text-xs font-bold">
          LIFE CARE LABORATORY
        </p>

        <p className="mt-1 text-[10px] text-white">
          Sample report
        </p>

      </div>
    </div>
  )
}
