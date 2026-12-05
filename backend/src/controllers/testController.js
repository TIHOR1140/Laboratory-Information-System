const pool = require('../config/db')
const HttpError = require('../utils/httpError')
const { logAudit } = require('../services/auditService')
const { parseDashRange } = require('../utils/referenceRange')

function normalizeAndValidateParameters(paramList) {
  return paramList.map((p, index) => {
    if (!p.name || p.name.trim() === '') {
      throw new HttpError(400, `Parameter #${index + 1} must have a valid name.`)
    }
    const maleRaw = p.male_reference_range ?? p.reference_range
    const femaleRaw = p.female_reference_range ?? p.reference_range

    const maleParsed = parseDashRange(maleRaw)
    if (!maleParsed) {
      throw new HttpError(
        400,
        `Parameter "${p.name.trim()}" Male reference range must be two numbers separated by "-" (e.g. 13.0 - 17.5) with min <= max.`
      )
    }

    const femaleParsed = parseDashRange(femaleRaw)
    if (!femaleParsed) {
      throw new HttpError(
        400,
        `Parameter "${p.name.trim()}" Female reference range must be two numbers separated by "-" (e.g. 12.0 - 15.5) with min <= max.`
      )
    }

    const maleRange = maleParsed.normalized
    const femaleRange = femaleParsed.normalized
    const combinedRange = maleRange === femaleRange ? maleRange : `M: ${maleRange} | F: ${femaleRange}`

    return {
      ...p,
      name: p.name.trim(),
      unit: (p.unit || '').trim(),
      male_reference_range: maleRange,
      female_reference_range: femaleRange,
      reference_range: combinedRange,
      display_order: p.display_order !== undefined ? Number(p.display_order) : index + 1,
    }
  })
}

async function listTests(req, res) {
  const result = await pool.query(`
    SELECT t.*,
      COALESCE(
        json_agg(
          json_build_object(
            'id', tp.id,
            'name', tp.name,
            'unit', tp.unit,
            'reference_range', tp.reference_range,
            'male_reference_range', COALESCE(tp.male_reference_range, tp.reference_range),
            'female_reference_range', COALESCE(tp.female_reference_range, tp.reference_range),
            'display_order', tp.display_order
          ) ORDER BY tp.display_order ASC, tp.created_at ASC
        ) FILTER (WHERE tp.id IS NOT NULL), '[]'
      ) as parameters
    FROM tests t
    LEFT JOIN test_parameters tp ON t.id = tp.test_id
    GROUP BY t.id
    ORDER BY t.category, t.name
  `)
  res.status(200).json({ tests: result.rows })
}

async function createTest(req, res) {
  const { name, code, category, price, reference_range, male_reference_range, female_reference_range, unit, prerequisites, parameters } = req.body

  if (!name || !code || !category || price === undefined) {
    throw new HttpError(400, 'Test name, code, category, and price are required.')
  }

  const rawParamList = Array.isArray(parameters) && parameters.length > 0
    ? parameters
    : [{
        name: name.trim(),
        unit: (unit || '').trim(),
        reference_range: (reference_range || '').trim(),
        male_reference_range: (male_reference_range || reference_range || '').trim(),
        female_reference_range: (female_reference_range || reference_range || '').trim(),
        display_order: 1,
      }]

  const paramList = normalizeAndValidateParameters(rawParamList)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const mainRefRange = paramList.length > 1 ? 'Multi-Parameter Panel' : (paramList[0]?.reference_range || '')
    const mainUnit = paramList.length > 1 ? 'Panel' : (paramList[0]?.unit || unit || '')

    const testRes = await client.query(
      `
        INSERT INTO tests (name, code, category, price, reference_range, unit, prerequisites)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `,
      [name.trim(), code.toUpperCase().trim(), category.trim(), price, mainRefRange, mainUnit, (prerequisites || '').trim()]
    )

    const newTest = testRes.rows[0]
    const createdParams = []

    for (const p of paramList) {
      const pRes = await client.query(
        `
          INSERT INTO test_parameters (test_id, name, unit, reference_range, male_reference_range, female_reference_range, display_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id, name, unit, reference_range, male_reference_range, female_reference_range, display_order
        `,
        [newTest.id, p.name, p.unit, p.reference_range, p.male_reference_range, p.female_reference_range, p.display_order]
      )
      createdParams.push(pRes.rows[0])
    }

    await client.query('COMMIT')
    await logAudit(req.auth.sub, 'Create Test', `Created test panel ${newTest.name} (${newTest.code}) with ${createdParams.length} parameter(s)`)

    res.status(201).json({
      ...newTest,
      parameters: createdParams
    })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

async function updateTest(req, res) {
  const { id } = req.params
  const { name, code, category, price, reference_range, male_reference_range, female_reference_range, unit, prerequisites, parameters } = req.body

  if (!name || !code || !category || price === undefined) {
    throw new HttpError(400, 'Test name, code, category, and price are required.')
  }

  const rawParamList = Array.isArray(parameters) && parameters.length > 0
    ? parameters
    : [{
        name: name.trim(),
        unit: (unit || '').trim(),
        reference_range: (reference_range || '').trim(),
        male_reference_range: (male_reference_range || reference_range || '').trim(),
        female_reference_range: (female_reference_range || reference_range || '').trim(),
        display_order: 1,
      }]

  const paramList = normalizeAndValidateParameters(rawParamList)

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const checkRes = await client.query('SELECT id FROM tests WHERE id = $1', [id])
    if (checkRes.rows.length === 0) {
      throw new HttpError(404, 'Test not found.')
    }

    const mainRefRange = paramList.length > 1 ? 'Multi-Parameter Panel' : (paramList[0]?.reference_range || '')
    const mainUnit = paramList.length > 1 ? 'Panel' : (paramList[0]?.unit || unit || '')

    const testRes = await client.query(
      `
        UPDATE tests
        SET name = $1, code = $2, category = $3, price = $4, reference_range = $5, unit = $6, prerequisites = $7, updated_at = NOW()
        WHERE id = $8
        RETURNING *
      `,
      [name.trim(), code.toUpperCase().trim(), category.trim(), price, mainRefRange, mainUnit, (prerequisites || '').trim(), id]
    )

    const updatedTest = testRes.rows[0]
    const keptParamIds = []
    const updatedParams = []

    for (const p of paramList) {
      if (p.id) {
        const upRes = await client.query(
          `
            UPDATE test_parameters
            SET name = $1, unit = $2, reference_range = $3, male_reference_range = $4, female_reference_range = $5, display_order = $6, updated_at = NOW()
            WHERE id = $7 AND test_id = $8
            RETURNING id, name, unit, reference_range, male_reference_range, female_reference_range, display_order
          `,
          [p.name, p.unit, p.reference_range, p.male_reference_range, p.female_reference_range, p.display_order, p.id, id]
        )
        if (upRes.rows.length > 0) {
          keptParamIds.push(upRes.rows[0].id)
          updatedParams.push(upRes.rows[0])
          continue
        }
      }

      const inRes = await client.query(
        `
          INSERT INTO test_parameters (test_id, name, unit, reference_range, male_reference_range, female_reference_range, display_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id, name, unit, reference_range, male_reference_range, female_reference_range, display_order
        `,
        [id, p.name, p.unit, p.reference_range, p.male_reference_range, p.female_reference_range, p.display_order]
      )
      keptParamIds.push(inRes.rows[0].id)
      updatedParams.push(inRes.rows[0])
    }

    // Delete parameters that are no longer part of this test
    if (keptParamIds.length > 0) {
      await client.query(
        'DELETE FROM test_parameters WHERE test_id = $1 AND NOT (id = ANY($2))',
        [id, keptParamIds]
      )
    }

    await client.query('COMMIT')
    await logAudit(req.auth.sub, 'Update Test', `Updated test panel ${updatedTest.name} (${updatedTest.code})`)

    res.status(200).json({
      ...updatedTest,
      parameters: updatedParams.sort((a, b) => a.display_order - b.display_order)
    })
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

async function deleteTest(req, res) {
  const { id } = req.params

  const checkResult = await pool.query('SELECT name, code FROM tests WHERE id = $1', [id])
  if (checkResult.rows.length === 0) {
    throw new HttpError(404, 'Test not found.')
  }

  const test = checkResult.rows[0]

  await pool.query('DELETE FROM tests WHERE id = $1', [id])
  await logAudit(req.auth.sub, 'Delete Test', `Deleted test ${test.name} (${test.code})`)

  res.status(200).json({ message: 'Test deleted successfully.' })
}

module.exports = {
  listTests,
  createTest,
  updateTest,
  deleteTest,
}
