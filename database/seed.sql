-- Seed initial data for Laboratory Information System (LIS)

-- 1. Insert Initial System Users
-- Passwords are hashed with bcrypt (rounds = 12)
-- Admin: admin@gmail.com / Password: Admin@123
INSERT INTO users (id, name, email, password_hash, role, is_active)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Admin User',
  'admin@gmail.com',
  '$2b$12$irjfkihxQOi6GUzMbm2/PeMV.Ht6ZoQ0tljFYzT1teCHd6Y15rDM6',
  'ADMIN',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

-- Receptionist: recep@gmail.com / Password: Recep@123
INSERT INTO users (id, name, email, password_hash, role, is_active)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  'Receptionist User',
  'recep@gmail.com',
  '$2b$12$Ot4CglNRB50ivwAqJbWHO.S/q1V6zfLbnKGMmumu2Yiy2kaXwRmDC',
  'RECEPTIONIST',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

-- Lab Technician: tech@gmail.com / Password: Tech@123
INSERT INTO users (id, name, email, password_hash, role, is_active)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  'Lab Technician User',
  'tech@gmail.com',
  '$2b$12$6mXhFAKfiTJfpvZNB/7cTODpCbJRCD1NbBSnz7aw3bnj78nqmqe4G',
  'TECHNICIAN',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

-- Patient User 1: patient@gmail.com / Password: Patient@123
INSERT INTO users (id, name, email, password_hash, role, is_active)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  'John Doe',
  'patient@gmail.com',
  '$2b$12$hBIpdMUZCiQ7yaAFmfIdVOAMwA78h0glNtbUnMtlz47inYX13N.Wu',
  'PATIENT',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

-- Patient User 2: jane.smith@example.com / Password: Patient@123
INSERT INTO users (id, name, email, password_hash, role, is_active)
VALUES (
  '55555555-5555-5555-5555-555555555555',
  'Jane Smith',
  'jane.smith@example.com',
  '$2b$12$hBIpdMUZCiQ7yaAFmfIdVOAMwA78h0glNtbUnMtlz47inYX13N.Wu',
  'PATIENT',
  TRUE
)
ON CONFLICT (email) DO NOTHING;

-- 2. Insert Patients Demographics & Contact Info
INSERT INTO patients (id, user_id, patient_code, first_name, last_name, email, phone, notification_preference, sms_enabled, email_enabled, date_of_birth, gender, address)
VALUES
  (
    'a1111111-1111-1111-1111-111111111111',
    '44444444-4444-4444-4444-444444444444',
    'PAT-2026-0001',
    'John',
    'Doe',
    'patient@gmail.com',
    '+15551234567',
    'BOTH',
    TRUE,
    TRUE,
    '1990-05-15',
    'Male',
    '123 Health Ave, Suite 10, New York, NY'
  ),
  (
    'a2222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555555',
    'PAT-2026-0002',
    'Jane',
    'Smith',
    'jane.smith@example.com',
    '+15559876543',
    'SMS',
    TRUE,
    FALSE,
    '1985-08-22',
    'Female',
    '456 Wellness Blvd, Boston, MA'
  )
ON CONFLICT DO NOTHING;

-- 3. Insert Laboratory Tests Catalog (10 Common Tests)
INSERT INTO tests (id, name, code, category, price, reference_range, unit, prerequisites)
VALUES
  ('c1111111-1111-1111-1111-111111111111', 'Complete Blood Count (CBC)', 'TEST-CBC-01', 'Hematology', 1200.00, 'Multi-Parameter Panel', 'Panel', 'No fasting required. Stay well hydrated before sample collection.'),
  ('c2222222-2222-2222-2222-222222222222', 'Fasting Blood Sugar (FBS)', 'TEST-FBS-02', 'Biochemistry', 600.00, '70 - 99', 'mg/dL', 'Requires 8-10 hours of overnight fasting (plain water permitted).'),
  ('c3333333-3333-3333-3333-333333333333', 'Lipid Profile Panel', 'TEST-LIPID-03', 'Biochemistry', 2200.00, 'Multi-Parameter Panel', 'Panel', 'Requires 10-12 hours of strict fasting (plain water permitted). Avoid alcohol for 24 hours prior.'),
  ('c4444444-4444-4444-4444-444444444444', 'Thyroid Stimulating Hormone (TSH)', 'TEST-TSH-04', 'Endocrinology', 1800.00, '0.4 - 4.0', 'mIU/L', 'Early morning collection recommended. Take thyroid medication after blood draw unless advised otherwise.'),
  ('c5555555-5555-5555-5555-555555555555', 'Liver Function Test (LFT)', 'TEST-LFT-05', 'Biochemistry', 2500.00, 'Multi-Parameter Panel', 'Panel', 'Avoid alcohol and heavy fatty meals for 24 hours prior to testing.'),
  ('c6666666-6666-6666-6666-666666666666', 'Renal Function Test (RFT)', 'TEST-RFT-06', 'Biochemistry', 2100.00, 'Multi-Parameter Panel', 'Panel', 'Stay well hydrated. Inform the lab if taking diuretics or creatinine supplements.'),
  ('c7777777-7777-7777-7777-777777777777', 'Glycated Hemoglobin (HbA1c)', 'TEST-HBA1C-07', 'Biochemistry', 2000.00, '4.0 - 5.6', '%', 'No fasting required. Can be taken at any time of day.'),
  ('c8888888-8888-8888-8888-888888888888', 'Serum Iron & Ferritin Profile', 'TEST-IRON-08', 'Hematology', 3200.00, 'Multi-Parameter Panel', 'Panel', 'Morning fasting sample preferred. Avoid iron supplements for 24 hours before collection.'),
  ('c9999999-9999-9999-9999-999999999999', 'Erythrocyte Sedimentation Rate (ESR)', 'TEST-ESR-09', 'Hematology', 550.00, 'M: 0 - 15 | F: 0 - 20', 'mm/h', 'No fasting required.'),
  ('caaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'C-Reactive Protein (CRP)', 'TEST-CRP-10', 'Immunology', 1500.00, '0 - 10', 'mg/L', 'No fasting required.')
ON CONFLICT (code) DO UPDATE SET
  prerequisites = CASE
    WHEN COALESCE(TRIM(tests.prerequisites), '') = '' THEN EXCLUDED.prerequisites
    ELSE tests.prerequisites
  END;

-- 3b. Insert Test Parameters with Gender-Specific Reference Ranges (idempotent by test code + parameter name)
INSERT INTO test_parameters (id, test_id, name, unit, reference_range, male_reference_range, female_reference_range, display_order)
SELECT
  v.id::uuid,
  t.id,
  v.name,
  v.unit,
  v.reference_range,
  v.male_reference_range,
  v.female_reference_range,
  v.display_order
FROM (
  VALUES
    ('10000000-0000-0000-0000-000000000001', 'TEST-CBC-01', 'Hemoglobin', 'g/dL', 'M: 13.5 - 17.5 | F: 12.0 - 15.5', '13.5 - 17.5', '12.0 - 15.5', 1),
    ('10000000-0000-0000-0000-000000000002', 'TEST-CBC-01', 'White Blood Cells (WBC)', '×10³/µL', '4.5 - 11.0', '4.5 - 11.0', '4.5 - 11.0', 2),
    ('10000000-0000-0000-0000-000000000003', 'TEST-CBC-01', 'Platelet Count', '×10³/µL', '150 - 450', '150 - 450', '150 - 450', 3),
    ('10000000-0000-0000-0000-000000000004', 'TEST-CBC-01', 'Red Blood Cells (RBC)', '×10⁶/µL', 'M: 4.5 - 5.9 | F: 4.1 - 5.1', '4.5 - 5.9', '4.1 - 5.1', 4),
    ('10000000-0000-0000-0000-000000000005', 'TEST-CBC-01', 'Hematocrit (PCV)', '%', 'M: 41.0 - 50.0 | F: 36.0 - 44.0', '41.0 - 50.0', '36.0 - 44.0', 5),
    ('20000000-0000-0000-0000-000000000001', 'TEST-FBS-02', 'Fasting Blood Glucose', 'mg/dL', '70 - 99', '70 - 99', '70 - 99', 1),
    ('30000000-0000-0000-0000-000000000001', 'TEST-LIPID-03', 'Total Cholesterol', 'mg/dL', '125 - 200', '125 - 200', '125 - 200', 1),
    ('30000000-0000-0000-0000-000000000002', 'TEST-LIPID-03', 'HDL Cholesterol', 'mg/dL', 'M: 40 - 60 | F: 50 - 60', '40 - 60', '50 - 60', 2),
    ('30000000-0000-0000-0000-000000000003', 'TEST-LIPID-03', 'LDL Cholesterol', 'mg/dL', '0 - 100', '0 - 100', '0 - 100', 3),
    ('30000000-0000-0000-0000-000000000004', 'TEST-LIPID-03', 'Triglycerides', 'mg/dL', '0 - 150', '0 - 150', '0 - 150', 4),
    ('40000000-0000-0000-0000-000000000001', 'TEST-TSH-04', 'TSH', 'mIU/L', '0.4 - 4.0', '0.4 - 4.0', '0.4 - 4.0', 1),
    ('50000000-0000-0000-0000-000000000001', 'TEST-LFT-05', 'Total Bilirubin', 'mg/dL', '0.1 - 1.2', '0.1 - 1.2', '0.1 - 1.2', 1),
    ('50000000-0000-0000-0000-000000000002', 'TEST-LFT-05', 'ALT (SGPT)', 'U/L', 'M: 10 - 40 | F: 7 - 35', '10 - 40', '7 - 35', 2),
    ('50000000-0000-0000-0000-000000000003', 'TEST-LFT-05', 'AST (SGOT)', 'U/L', 'M: 10 - 40 | F: 9 - 32', '10 - 40', '9 - 32', 3),
    ('50000000-0000-0000-0000-000000000004', 'TEST-LFT-05', 'Alkaline Phosphatase (ALP)', 'U/L', '44 - 147', '44 - 147', '44 - 147', 4),
    ('50000000-0000-0000-0000-000000000005', 'TEST-LFT-05', 'Serum Albumin', 'g/dL', '3.5 - 5.0', '3.5 - 5.0', '3.5 - 5.0', 5),
    ('60000000-0000-0000-0000-000000000001', 'TEST-RFT-06', 'Serum Creatinine', 'mg/dL', 'M: 0.74 - 1.35 | F: 0.59 - 1.04', '0.74 - 1.35', '0.59 - 1.04', 1),
    ('60000000-0000-0000-0000-000000000002', 'TEST-RFT-06', 'Blood Urea Nitrogen (BUN)', 'mg/dL', '6 - 20', '6 - 20', '6 - 20', 2),
    ('60000000-0000-0000-0000-000000000003', 'TEST-RFT-06', 'Serum Uric Acid', 'mg/dL', 'M: 3.4 - 7.0 | F: 2.4 - 6.0', '3.4 - 7.0', '2.4 - 6.0', 3),
    ('60000000-0000-0000-0000-000000000004', 'TEST-RFT-06', 'Serum Sodium', 'mEq/L', '136 - 145', '136 - 145', '136 - 145', 4),
    ('60000000-0000-0000-0000-000000000005', 'TEST-RFT-06', 'Serum Potassium', 'mEq/L', '3.5 - 5.1', '3.5 - 5.1', '3.5 - 5.1', 5),
    ('70000000-0000-0000-0000-000000000001', 'TEST-HBA1C-07', 'HbA1c', '%', '4.0 - 5.6', '4.0 - 5.6', '4.0 - 5.6', 1),
    ('80000000-0000-0000-0000-000000000001', 'TEST-IRON-08', 'Serum Iron', 'µg/dL', 'M: 65 - 176 | F: 50 - 170', '65 - 176', '50 - 170', 1),
    ('80000000-0000-0000-0000-000000000002', 'TEST-IRON-08', 'Serum Ferritin', 'ng/mL', 'M: 24 - 336 | F: 11 - 307', '24 - 336', '11 - 307', 2),
    ('80000000-0000-0000-0000-000000000003', 'TEST-IRON-08', 'Total Iron Binding Capacity (TIBC)', 'µg/dL', '240 - 450', '240 - 450', '240 - 450', 3),
    ('90000000-0000-0000-0000-000000000001', 'TEST-ESR-09', 'ESR (1st Hour)', 'mm/h', 'M: 0 - 15 | F: 0 - 20', '0 - 15', '0 - 20', 1),
    ('a0000000-0000-0000-0000-000000000001', 'TEST-CRP-10', 'C-Reactive Protein', 'mg/L', '0 - 10', '0 - 10', '0 - 10', 1)
) AS v(id, test_code, name, unit, reference_range, male_reference_range, female_reference_range, display_order)
JOIN tests t ON t.code = v.test_code
WHERE NOT EXISTS (
  SELECT 1 FROM test_parameters tp WHERE tp.test_id = t.id AND tp.name = v.name
)
ON CONFLICT DO NOTHING;

-- 4. Insert Appointments
INSERT INTO appointments (id, patient_id, assigned_to, appointment_date, reason, status, notes)
VALUES
  (
    'b1111111-1111-1111-1111-111111111111',
    '44444444-4444-4444-4444-444444444444',
    '33333333-3333-3333-3333-333333333333',
    NOW() - INTERVAL '1 day',
    'Annual Health Checkup',
    'COMPLETED',
    'Patient fasted for 12 hours prior to test collection.'
  ),
  (
    'b2222222-2222-2222-2222-222222222222',
    '55555555-5555-5555-5555-555555555555',
    '33333333-3333-3333-3333-333333333333',
    NOW() + INTERVAL '1 day',
    'Routine Blood Screening',
    'SCHEDULED',
    'Patient requested morning appointment.'
  )
ON CONFLICT DO NOTHING;

-- 5. Insert Samples (Barcode Tracking)
INSERT INTO samples (id, appointment_id, sample_type, barcode, status, collected_at, collected_by)
VALUES
  (
    'e1111111-1111-1111-1111-111111111111',
    'b1111111-1111-1111-1111-111111111111',
    'Blood (EDTA Tube)',
    'BAR-2026-00189',
    'COMPLETED',
    NOW() - INTERVAL '23 hours',
    '33333333-3333-3333-3333-333333333333'
  ),
  (
    'e2222222-2222-2222-2222-222222222222',
    'b2222222-2222-2222-2222-222222222222',
    'Blood (Serum Separator Tube)',
    'BAR-2026-00190',
    'PENDING',
    NULL,
    NULL
  )
ON CONFLICT (barcode) DO NOTHING;

-- 6. Insert Test Results (Manual Entry from Semi-Automatic Equipment)
INSERT INTO test_results (id, appointment_id, sample_id, test_id, parameter_id, result_value, unit, reference_range, equipment_name, is_normal, remarks, entered_by)
SELECT
  v.id::uuid,
  v.appointment_id::uuid,
  v.sample_id::uuid,
  t.id,
  tp.id,
  v.result_value,
  v.unit,
  v.reference_range,
  v.equipment_name,
  v.is_normal,
  v.remarks,
  v.entered_by::uuid
FROM (
  VALUES
    (
      'f1111111-1111-1111-1111-111111111111',
      'b1111111-1111-1111-1111-111111111111',
      'e1111111-1111-1111-1111-111111111111',
      'TEST-CBC-01',
      'White Blood Cells (WBC)',
      '6.8',
      '×10³/µL',
      '4.5 - 11.0',
      'Sysmex XP-300 Automated Analyzer',
      TRUE,
      'WBC count within normal limits.',
      '33333333-3333-3333-3333-333333333333'
    ),
    (
      'f2222222-2222-2222-2222-222222222222',
      'b1111111-1111-1111-1111-111111111111',
      'e1111111-1111-1111-1111-111111111111',
      'TEST-FBS-02',
      'Fasting Blood Glucose',
      '92',
      'mg/dL',
      '70 - 99',
      'Mindray BS-240 Chemistry Analyzer',
      TRUE,
      'Fasting blood glucose normal.',
      '33333333-3333-3333-3333-333333333333'
    )
) AS v(id, appointment_id, sample_id, test_code, param_name, result_value, unit, reference_range, equipment_name, is_normal, remarks, entered_by)
JOIN tests t ON t.code = v.test_code
JOIN test_parameters tp ON tp.test_id = t.id AND tp.name = v.param_name
WHERE EXISTS (SELECT 1 FROM appointments a WHERE a.id = v.appointment_id::uuid)
ON CONFLICT DO NOTHING;

-- 7. Insert Automated PDF Reports Status Tracking
INSERT INTO reports (id, appointment_id, patient_id, report_number, pdf_path, status, sent_via_email, sent_via_sms, generated_at)
VALUES (
  'd1111111-1111-1111-1111-111111111111',
  'b1111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444444',
  'REP-2026-8801',
  '/reports/2026/REP-2026-8801.pdf',
  'GENERATED',
  TRUE,
  TRUE,
  NOW() - INTERVAL '20 hours'
)
ON CONFLICT (report_number) DO NOTHING;

-- 8. Insert Integrated Billing & Payments
INSERT INTO invoices (id, appointment_id, total_amount, discount, net_amount, payment_status)
VALUES (
  'fa111111-1111-1111-1111-111111111111',
  'b1111111-1111-1111-1111-111111111111',
  65.00,
  5.00,
  60.00,
  'PAID'
)
ON CONFLICT (appointment_id) DO NOTHING;

INSERT INTO payments (id, invoice_id, amount_paid, payment_method, collected_by, collected_at)
VALUES (
  'fb111111-1111-1111-1111-111111111111',
  'fa111111-1111-1111-1111-111111111111',
  60.00,
  'CASH',
  '22222222-2222-2222-2222-222222222222',
  NOW() - INTERVAL '24 hours'
)
ON CONFLICT DO NOTHING;
