require('dotenv').config()
const pool = require('./src/config/db')

async function run() {
  console.log('Starting LIS Database Schema Upgrade...')
  const client = await pool.connect()
  try {
    console.log('Checking and adding columns to the users table...')
    
    // Add two_factor_enabled
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE
    `)
    console.log('✔ Column "two_factor_enabled" verified/added.')

    // Add two_factor_secret
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS two_factor_secret TEXT
    `)
    console.log('✔ Column "two_factor_secret" verified/added.')

    // Add two_factor_method
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS two_factor_method VARCHAR(50) DEFAULT 'TOTP'
    `)
    console.log('✔ Column "two_factor_method" verified/added.')

    // Add email_otp_code
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS email_otp_code VARCHAR(6) DEFAULT NULL
    `)
    console.log('✔ Column "email_otp_code" verified/added.')

    // Add email_otp_expires_at
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS email_otp_expires_at TIMESTAMPTZ DEFAULT NULL
    `)
    console.log('✔ Column "email_otp_expires_at" verified/added.')

    // Add reset_password_token
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS reset_password_token VARCHAR(255) DEFAULT NULL
    `)
    console.log('✔ Column "reset_password_token" verified/added.')

    // Add reset_password_expires
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS reset_password_expires TIMESTAMPTZ DEFAULT NULL
    `)
    console.log('✔ Column "reset_password_expires" verified/added.')

    // Add patient_code to patients table
    await client.query(`
      ALTER TABLE patients 
      ADD COLUMN IF NOT EXISTS patient_code VARCHAR(50) UNIQUE
    `)
    console.log('✔ Column "patient_code" verified/added to patients table.')

    // Backfill patient_code for existing patients without one
    const unassignedPatients = await client.query(`SELECT id FROM patients WHERE patient_code IS NULL ORDER BY created_at ASC`)
    let counter = 1
    for (const p of unassignedPatients.rows) {
      const code = `PAT-2026-${String(counter).padStart(4, '0')}`
      await client.query(`UPDATE patients SET patient_code = $1 WHERE id = $2`, [code, p.id])
      counter++
    }
    if (unassignedPatients.rows.length > 0) {
      console.log(`✔ Generated unique patient_codes for ${unassignedPatients.rows.length} existing patient(s).`)
    }

    // Create test_parameters table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_parameters (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        test_id UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        unit VARCHAR(50) NOT NULL,
        reference_range VARCHAR(255) NOT NULL,
        male_reference_range VARCHAR(255),
        female_reference_range VARCHAR(255),
        display_order INT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE test_parameters
        ADD COLUMN IF NOT EXISTS male_reference_range VARCHAR(255),
        ADD COLUMN IF NOT EXISTS female_reference_range VARCHAR(255);
      UPDATE test_parameters
        SET male_reference_range = COALESCE(male_reference_range, reference_range),
            female_reference_range = COALESCE(female_reference_range, reference_range)
        WHERE male_reference_range IS NULL OR female_reference_range IS NULL;
    `)
    console.log('✔ Table "test_parameters" and gender-specific range columns verified/created.')

    await client.query(`
      CREATE TABLE IF NOT EXISTS pending_registrations (
        id UUID PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        date_of_birth DATE NOT NULL,
        gender VARCHAR(30) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        phone VARCHAR(50) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        otp_hash VARCHAR(64) NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)
    console.log('✔ Table "pending_registrations" verified/created.')

    // Update tests table columns
    await client.query(`
      ALTER TABLE tests ADD COLUMN IF NOT EXISTS reference_range TEXT DEFAULT '';
      ALTER TABLE tests ADD COLUMN IF NOT EXISTS unit VARCHAR(50) DEFAULT '';
      ALTER TABLE tests ADD COLUMN IF NOT EXISTS prerequisites TEXT DEFAULT '';
    `)
    console.log('✔ Table "tests" columns updated.')

    // Backfill prerequisites for existing tests that don't have one yet
    const prerequisiteRules = [
      {
        pattern: /fbs|fasting blood sugar|fasting blood glucose/i,
        prerequisites: 'Requires 8-10 hours of overnight fasting (only plain water permitted). Book a morning slot and avoid strenuous exercise before the test.'
      },
      {
        pattern: /lipid|cholesterol|triglyceride/i,
        prerequisites: 'Requires 10-12 hours of strict fasting (only plain water permitted). Avoid alcohol and high-fat meals for 24 hours prior. Book a morning slot.'
      },
      {
        pattern: /cbc|fbc|complete blood count|full blood count/i,
        prerequisites: 'No fasting required. Eat normally and stay well hydrated before sample collection.'
      },
      {
        pattern: /tsh|thyroid/i,
        prerequisites: 'No strict fasting required. Early morning collection is recommended. If taking thyroid medication, take it after the blood draw unless advised otherwise.'
      },
      {
        pattern: /hba1c|glycated/i,
        prerequisites: 'No fasting required. Can be taken at any time of day.'
      },
      {
        pattern: /lft|liver function/i,
        prerequisites: '8-10 hours fasting recommended. Avoid alcohol for 24 hours prior and inform staff of regular medications.'
      },
      {
        pattern: /rft|kft|kidney|renal function/i,
        prerequisites: '8 hours fasting recommended. Stay normally hydrated and avoid intense exercise before testing.'
      },
      {
        pattern: /ogtt|glucose tolerance/i,
        prerequisites: '8-12 hours overnight fasting required. Plan to stay 2-3 hours for multiple blood draws; avoid smoking or exercise during the test.'
      },
      {
        pattern: /urine|ufr|urinalysis/i,
        prerequisites: 'First-morning midstream urine sample preferred using a sterile container. Clean the area before collection.'
      },
      {
        pattern: /culture/i,
        prerequisites: 'Collect in a sterile container before starting antibiotics (or inform the lab if already on antibiotics).'
      },
      {
        pattern: /coagulation|pt\/inr|aptt|inr/i,
        prerequisites: 'No fasting required. Declare any blood-thinning medications (e.g., Warfarin, Aspirin) and time of last dose.'
      }
    ]

    const existingTests = await client.query(
      `SELECT id, name, code FROM tests WHERE COALESCE(TRIM(prerequisites), '') = ''`
    )
    let backfilledCount = 0
    for (const test of existingTests.rows) {
      const label = `${test.name} ${test.code}`
      const match = prerequisiteRules.find((rule) => rule.pattern.test(label))
      if (match) {
        await client.query(`UPDATE tests SET prerequisites = $1 WHERE id = $2`, [match.prerequisites, test.id])
        backfilledCount++
      }
    }
    if (backfilledCount > 0) {
      console.log(`✔ Backfilled prerequisites for ${backfilledCount} existing test(s).`)
    }

    // Update samples table
    await client.query(`
      ALTER TABLE samples ADD COLUMN IF NOT EXISTS sample_type VARCHAR(100) DEFAULT 'Blood';
      ALTER TABLE samples ALTER COLUMN barcode DROP NOT NULL;
    `)
    console.log('✔ Table "samples" updated.')

    // Update test_results table
    await client.query(`
      ALTER TABLE test_results ADD COLUMN IF NOT EXISTS sample_id UUID REFERENCES samples(id) ON DELETE CASCADE;
      ALTER TABLE test_results ADD COLUMN IF NOT EXISTS parameter_id UUID REFERENCES test_parameters(id) ON DELETE CASCADE;
      ALTER TABLE test_results DROP CONSTRAINT IF EXISTS test_results_appointment_id_test_id_key;
      ALTER TABLE test_results DROP CONSTRAINT IF EXISTS test_results_appointment_id_test_id_parameter_id_key;
      ALTER TABLE test_results ADD CONSTRAINT test_results_appointment_id_test_id_parameter_id_key UNIQUE (appointment_id, test_id, parameter_id);
      ALTER TABLE test_results ADD COLUMN IF NOT EXISTS equipment_name VARCHAR(100) DEFAULT 'Semi-Automatic Analyzer';
      ALTER TABLE test_results ADD COLUMN IF NOT EXISTS unit VARCHAR(50);
      ALTER TABLE test_results ADD COLUMN IF NOT EXISTS reference_range VARCHAR(255);
    `)
    console.log('✔ Table "test_results" updated.')

    console.log('Database Schema Upgrade completed successfully!')
  } catch (err) {
    console.error('❌ Database migration failed:', err.message)
    process.exit(1)
  } finally {
    client.release()
    await pool.end()
  }
}

run()
