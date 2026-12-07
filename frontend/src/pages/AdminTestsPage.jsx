import { useEffect, useMemo, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { ClipboardPlus, LoaderCircle, Trash2, Edit, Search, Plus, ArrowUp, ArrowDown, ListFilter, ChevronDown, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { parseDashRange } from '../lib/referenceRange.js'
import { PageHeader } from '../components/ui/PageHeader.jsx'
import { AlertBanner } from '../components/ui/AlertBanner.jsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx'

// ─── Common lab measurement units ───────────────────────────────────────────
const LAB_UNITS = [
  // Concentration / mass per volume
  'g/dL', 'mg/dL', 'µg/dL', 'ng/dL', 'pg/dL',
  'g/L', 'mg/L', 'µg/L', 'ng/L', 'pg/L',
  'mmol/L', 'µmol/L', 'nmol/L', 'pmol/L',
  'mEq/L', 'µEq/L',
  'mg/24h', 'g/24h', 'µg/24h',
  // Counts / cells
  'cells/µL', '×10³/µL', '×10⁶/µL', '×10⁹/L', '×10¹²/L',
  '/µL', '/mL', '/hpf', '/lpf',
  // Percentage / ratio
  '%', 'ratio', 'index',
  // Volume / size
  'fL', 'pg', 'µm',
  // Enzyme / activity
  'U/L', 'IU/L', 'mIU/L', 'µIU/mL', 'mIU/mL',
  'U/mL', 'kU/L', 'kIU/L',
  // Pressure
  'mm Hg', 'kPa',
  // Time
  'sec', 'min', 'h',
  // Urine specific
  'mOsm/kg', 'mOsm/L', 'g/g creatinine', 'mg/g creatinine',
  // Concentration variants
  'pg/mL', 'ng/mL', 'µg/mL', 'mg/mL', 'IU/mL', 'ng/dL', 'nmol/dL',
  // Misc
  'INR', 'titre', 'copies/mL',
  'mL/min', 'mL/min/1.73m²', 'µg/g', 'mg/kg', 'ng/kg',
]

export function AdminTestsPage() {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [expandedIds, setExpandedIds] = useState({})

  // Form State
  const [editId, setEditId] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [form, setForm] = useState({ name: '', code: '', category: 'Biochemistry', price: '', prerequisites: '' })
  const [parameters, setParameters] = useState([
    { name: '', unit: '', male_reference_range: '', female_reference_range: '' }
  ])

  const loadTests = async () => {
    setLoading(true)
    try {
      const response = await api.get('/tests')
      setTests(response.data.tests)
    } catch (loadError) {
      setError(loadError?.response?.data?.message || 'Unable to load laboratory tests catalog.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const loadTimer = window.setTimeout(() => void loadTests(), 0)
    return () => window.clearTimeout(loadTimer)
  }, [])

  const categories = useMemo(() => {
    const counts = tests.reduce((acc, t) => {
      const cat = t.category || 'Other'
      acc[cat] = (acc[cat] || 0) + 1
      return acc
    }, {})
    return Object.entries(counts)
  }, [tests])

  const filteredTests = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tests.filter((test) => {
      if (categoryFilter !== 'ALL' && test.category !== categoryFilter) return false
      if (!query) return true
      const paramNames = (test.parameters || []).map((p) => p.name).join(' ').toLowerCase()
      const searchable = [test.name, test.code, test.category, paramNames].join(' ').toLowerCase()
      return searchable.includes(query)
    })
  }, [search, categoryFilter, tests])

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const allExpanded = filteredTests.length > 0 && filteredTests.every((t) => expandedIds[t.id])
  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedIds({})
    } else {
      const next = {}
      filteredTests.forEach((t) => {
        next[t.id] = true
      })
      setExpandedIds(next)
    }
  }

  const handleAddParameterRow = () => {
    setParameters((prev) => [...prev, { name: '', unit: '', male_reference_range: '', female_reference_range: '' }])
  }

  const handleParameterChange = (index, field, value) => {
    setParameters((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const handleRemoveParameterRow = (index) => {
    if (parameters.length <= 1) {
      setError('A test must contain at least one parameter.')
      return
    }
    setParameters((prev) => prev.filter((_, i) => i !== index))
  }

  const handleMoveParameter = (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= parameters.length) return

    setParameters((prev) => {
      const next = [...prev]
      const temp = next[index]
      next[index] = next[targetIndex]
      next[targetIndex] = temp
      return next
    })
  }

  const resetForm = () => {
    setEditId(null)
    setForm({ name: '', code: '', category: 'Biochemistry', price: '', prerequisites: '' })
    setParameters([{ name: '', unit: '', male_reference_range: '', female_reference_range: '' }])
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    // Validate parameters
    for (let i = 0; i < parameters.length; i++) {
      const p = parameters[i]
      if (!p.name.trim()) {
        setError(`Parameter #${i + 1} must have a valid Parameter Name.`)
        setSaving(false)
        return
      }
      const maleParsed = parseDashRange(p.male_reference_range)
      if (!maleParsed) {
        setError(`Parameter #${i + 1} (${p.name.trim()}): Male reference range is required and must use "-" (e.g. 13.0 - 17.5) with min <= max.`)
        setSaving(false)
        return
      }
      const femaleParsed = parseDashRange(p.female_reference_range)
      if (!femaleParsed) {
        setError(`Parameter #${i + 1} (${p.name.trim()}): Female reference range is required and must use "-" (e.g. 12.0 - 15.5) with min <= max.`)
        setSaving(false)
        return
      }
    }

    const payload = {
      ...form,
      price: parseFloat(form.price) || 0,
      parameters: parameters.map((p, idx) => ({
        ...p,
        male_reference_range: parseDashRange(p.male_reference_range).normalized,
        female_reference_range: parseDashRange(p.female_reference_range).normalized,
        display_order: idx + 1
      }))
    }

    try {
      if (editId) {
        await api.put(`/tests/${editId}`, payload)
        setMessage('Test panel updated successfully.')
      } else {
        await api.post('/tests', payload)
        setMessage('Test panel created successfully.')
      }
      resetForm()
      await loadTests()
    } catch (submitError) {
      setError(submitError?.response?.data?.message || 'Unable to save test configuration.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (test) => {
    setEditId(test.id)
    setForm({
      name: test.name,
      code: test.code,
      category: test.category,
      price: test.price,
      prerequisites: test.prerequisites || ''
    })

    if (Array.isArray(test.parameters) && test.parameters.length > 0) {
      setParameters(
        test.parameters.map(p => ({
          id: p.id,
          name: p.name,
          unit: p.unit || '',
          male_reference_range: p.male_reference_range || p.reference_range || '',
          female_reference_range: p.female_reference_range || p.reference_range || '',
        }))
      )
    } else {
      setParameters([
        {
          name: test.name,
          unit: test.unit || '',
          male_reference_range: test.reference_range || '',
          female_reference_range: test.reference_range || '',
        }
      ])
    }
  }

  const handleDelete = async () => {
    if (!confirmDeleteId) return
    setSaving(true)
    setError('')
    setMessage('')

    try {
      await api.delete(`/tests/${confirmDeleteId}`)
      setMessage('Test deleted successfully.')
      setConfirmDeleteId(null)
      await loadTests()
    } catch (deleteError) {
      setError(deleteError?.response?.data?.message || 'Unable to delete test.')
      setConfirmDeleteId(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lab Settings"
        title="Diagnostics Test Directory"
        description="Create multi-parameter test panels and specify measurement units, reference ranges, and display order."
        actions={
          <label className="flex h-10 w-full sm:w-64 items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition">
            <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search test, code, parameter..."
              aria-label="Search tests"
              className="input-bare w-full border-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
            />
          </label>
        }
      />

      {message && <AlertBanner tone="success">{message}</AlertBanner>}
      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr] items-start">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editId ? 'Modify Test Panel' : 'Add Multi-Parameter Test'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {editId ? 'Edit panel properties and parameter ranges' : 'Create a new test with one or multiple parameters'}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Test Panel Name"
              value={form.name}
              onChange={(value) => setForm((c) => ({ ...c, name: value }))}
              placeholder="e.g. Complete Blood Count (CBC)"
            />
            <TextField
              label="Short Code"
              value={form.code}
              onChange={(value) => setForm((c) => ({ ...c, code: value }))}
              placeholder="e.g. CBC"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Category</span>
              <select
                value={form.category}
                onChange={(e) => setForm((c) => ({ ...c, category: e.target.value }))}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm text-slate-900 dark:text-slate-100 transition"
              >
                <option value="Biochemistry">Biochemistry</option>
                <option value="Hematology">Hematology</option>
                <option value="Clinical Pathology">Clinical Pathology</option>
                <option value="Immunology">Immunology</option>
                <option value="Microbiology">Microbiology</option>
                <option value="Endocrinology">Endocrinology</option>
              </select>
            </label>

            <TextField
              label="Pricing (LKR)"
              type="number"
              value={form.price}
              onChange={(value) => setForm((c) => ({ ...c, price: value }))}
              placeholder="1200.00"
            />
          </div>

          <label className="block space-y-1.5 w-full">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Prerequisites / Patient Preparation (Optional)
            </span>
            <textarea
              rows={2}
              value={form.prerequisites}
              onChange={(event) => setForm((c) => ({ ...c, prerequisites: event.target.value }))}
              placeholder="e.g. Requires 8-10 hours overnight fasting (plain water only). Book a morning slot."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition"
            />
          </label>

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <ListFilter className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Test Parameters ({parameters.length})
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddParameterRow}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950 transition"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Parameter
              </button>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {parameters.map((param, index) => (
                <div
                  key={index}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Parameter #{index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveParameter(index, -1)}
                        aria-label={`Move parameter ${index + 1} up`}
                        className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 transition"
                        title="Move Up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === parameters.length - 1}
                        onClick={() => handleMoveParameter(index, 1)}
                        aria-label={`Move parameter ${index + 1} down`}
                        className="p-1.5 rounded-md text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 transition"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveParameterRow(index)}
                        aria-label={`Remove parameter ${index + 1}`}
                        className="p-1.5 rounded-md text-slate-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 transition ml-0.5"
                        title="Remove Parameter"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      placeholder="Name (e.g. Hemoglobin)"
                      value={param.name}
                      onChange={(e) => handleParameterChange(index, 'name', e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 transition"
                    />
                    <UnitCombobox
                      value={param.unit}
                      onChange={(val) => handleParameterChange(index, 'unit', val)}
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Male Ref Range *
                      </span>
                      <input
                        type="text"
                        required
                        pattern="^\s*\d+(\.\d+)?\s*-\s*\d+(\.\d+)?\s*$"
                        title='Enter two numbers separated by "-" (e.g. 13.5 - 17.5)'
                        placeholder="Male (e.g. 13.5 - 17.5)"
                        value={param.male_reference_range}
                        onChange={(e) => handleParameterChange(index, 'male_reference_range', e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 transition"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Female Ref Range *
                      </span>
                      <input
                        type="text"
                        required
                        pattern="^\s*\d+(\.\d+)?\s*-\s*\d+(\.\d+)?\s*$"
                        title='Enter two numbers separated by "-" (e.g. 12.0 - 15.5)'
                        placeholder="Female (e.g. 12.0 - 15.5)"
                        value={param.female_reference_range}
                        onChange={(e) => handleParameterChange(index, 'female_reference_range', e.target.value)}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-blue-500 transition"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition disabled:opacity-60"
            >
              {saving && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {editId ? 'Update Test Panel' : 'Add to Catalog'}
            </button>
          </div>
        </form>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Catalog Directory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredTests.length} of {tests.length} {tests.length === 1 ? 'panel' : 'panels'} shown
              </p>
            </div>

            {filteredTests.length > 0 && (
              <button
                type="button"
                onClick={toggleExpandAll}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${allExpanded ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            )}
          </div>

          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-4 py-2.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  categoryFilter === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                All ({tests.length})
              </button>
              {categories.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    categoryFilter === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat} ({count})
                </button>
              ))}
            </div>
          )}

          <div>
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-12 text-slate-500 dark:text-slate-400 text-sm">
                <LoaderCircle className="h-5 w-5 animate-spin text-blue-600" /> Loading diagnostics catalog...
              </div>
            ) : filteredTests.length ? (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800 max-h-[720px] overflow-y-auto">
                {filteredTests.map((test) => {
                  const isExpanded = Boolean(expandedIds[test.id])
                  const isEditing = editId === test.id
                  const paramCount = (test.parameters || []).length

                  return (
                    <div
                      key={test.id}
                      className={`transition-colors ${
                        isEditing
                          ? 'border-l-2 border-l-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="px-4 sm:px-5 py-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() => toggleExpand(test.id)}
                          aria-expanded={isExpanded}
                          className="flex-1 min-w-0 text-left flex items-start gap-2.5 group"
                        >
                          <ChevronDown
                            className={`mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform ${
                              isExpanded ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="inline-block rounded bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 uppercase">
                                {test.code}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate">
                                {test.name}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{test.category}</span>
                              <span aria-hidden="true">•</span>
                              <span className="tabular-nums">
                                {paramCount} {paramCount === 1 ? 'parameter' : 'parameters'}
                              </span>
                              {test.prerequisites && (
                                <>
                                  <span aria-hidden="true">•</span>
                                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                                    Prep required
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center justify-between gap-3 sm:justify-end pl-6 sm:pl-0 shrink-0">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            LKR {parseFloat(test.price).toFixed(2)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(test)}
                              aria-label={`Edit ${test.name}`}
                              className="rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition"
                              title="Edit Test Panel"
                            >
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(test.id)}
                              aria-label={`Delete ${test.name}`}
                              className="rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400 transition"
                              title="Delete Test Panel"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-4 sm:px-5 pb-4 pl-10 sm:pl-11 space-y-2.5">
                          {test.prerequisites && (
                            <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                              <span className="font-semibold uppercase tracking-wider text-[10px] text-amber-700 dark:text-amber-400 block">
                                Patient Preparation
                              </span>
                              <p className="mt-0.5 leading-relaxed">{test.prerequisites}</p>
                            </div>
                          )}

                          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  <th className="px-3 py-2">Parameter</th>
                                  <th className="px-3 py-2">Male Range</th>
                                  <th className="px-3 py-2">Female Range</th>
                                  <th className="px-3 py-2 text-right">Unit</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 tabular-nums">
                                {(test.parameters || []).map((p, idx) => (
                                  <tr key={p.id || idx} className="bg-white dark:bg-slate-900">
                                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">
                                      {p.name}
                                    </td>
                                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                      {p.male_reference_range || p.reference_range || '—'}
                                    </td>
                                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                      {p.female_reference_range || p.reference_range || '—'}
                                    </td>
                                    <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                      {p.unit || '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No tests match the current filter.
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Test Panel"
        message="Are you sure you want to delete this test panel and all its parameters?"
        confirmLabel="Delete Test"
        tone="danger"
        loading={saving}
      />
    </div>
  )
}

function TextField({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <label className="block space-y-1.5 w-full">
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required
        className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition"
      />
    </label>
  )
}

// ─── Searchable unit combobox (portal-based to escape overflow containers) ──
function UnitCombobox({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [dropStyle, setDropStyle] = useState({})
  const containerRef = useRef(null)
  const inputRef = useRef(null)

  // Compute dropdown position from the trigger's bounding rect
  const updatePosition = () => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const viewportH = window.innerHeight
    const dropH = 192 // max-h ~176px + border
    const spaceBelow = viewportH - rect.bottom
    const goAbove = spaceBelow < dropH && rect.top > dropH

    setDropStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
      ...(goAbove
        ? { bottom: viewportH - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    })
  }

  // Reposition on scroll / resize while open
  useEffect(() => {
    if (!open) return
    updatePosition()
    window.addEventListener('scroll', updatePosition, true)
    window.addEventListener('resize', updatePosition)
    return () => {
      window.removeEventListener('scroll', updatePosition, true)
      window.removeEventListener('resize', updatePosition)
    }
  }, [open])

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (
        containerRef.current && !containerRef.current.contains(e.target) &&
        !document.getElementById('unit-combobox-portal')?.contains(e.target)
      ) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return LAB_UNITS
    return LAB_UNITS.filter((u) => u.toLowerCase().includes(q))
  }, [query])

  const handleSelect = (unit) => {
    onChange(unit)
    setOpen(false)
    setQuery('')
  }

  const handleInputChange = (e) => {
    const val = e.target.value
    setQuery(val)
    onChange(val)
    setOpen(true)
  }

  const handleClear = () => {
    onChange('')
    setQuery('')
    inputRef.current?.focus()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') { setOpen(false); setQuery('') }
    if (e.key === 'Enter' && open && filtered.length === 1) {
      e.preventDefault()
      handleSelect(filtered[0])
    }
  }

  // Portal target — reuse a single div appended to body
  const getPortalRoot = () => {
    let el = document.getElementById('unit-combobox-portal')
    if (!el) {
      el = document.createElement('div')
      el.id = 'unit-combobox-portal'
      document.body.appendChild(el)
    }
    return el
  }

  const dropdown = open ? (
    <div style={dropStyle} className="rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
      {filtered.length === 0 ? (
        <div className="px-3 py-2 text-[11px] text-slate-400 italic">
          No match — &ldquo;{query}&rdquo; will be saved as-is
        </div>
      ) : (
        <ul className="max-h-44 overflow-y-auto divide-y divide-slate-50">
          {filtered.map((unit) => (
            <li key={unit}>
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); handleSelect(unit) }}
                className={`w-full px-3 py-1.5 text-left text-xs font-medium transition
                  ${value === unit
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'}`}
              >
                {unit}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  ) : null

  return (
    <>
      <div ref={containerRef} className="relative">
        <div
          className={`flex items-center gap-1 rounded-xl border bg-white px-2 py-1.5 transition
            ${open ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'}`}
        >
          <Search className="h-3 w-3 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder={value || 'Unit (e.g. g/dL)'}
            value={open ? query : value}
            onFocus={() => { setOpen(true); setQuery('') }}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            className="min-w-0 flex-1 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400"
          />
          {value ? (
            <button type="button" onClick={handleClear} className="shrink-0 text-slate-400 hover:text-slate-700 transition">
              <X className="h-3 w-3" />
            </button>
          ) : (
            <button type="button" onClick={() => { setOpen((o) => !o); inputRef.current?.focus() }} className="shrink-0 text-slate-400 hover:text-slate-600 transition">
              <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Render dropdown outside the scroll container via portal */}
      {open && typeof document !== 'undefined'
        ? ReactDOM.createPortal(dropdown, getPortalRoot())
        : null}
    </>
  )
}

