CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    age INTEGER NOT NULL CHECK (age > 0 AND age < 150),
    gender TEXT CHECK (gender IN ('male', 'female', 'other')),
    condition TEXT NOT NULL,
    medical_notes TEXT,
    contact_phone TEXT,
    contact_email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_patients_doctor_id ON patients(doctor_id);
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Doctors see own patients" ON patients FOR SELECT USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors insert own patients" ON patients FOR INSERT WITH CHECK (auth.uid() = doctor_id);
CREATE POLICY "Doctors update own patients" ON patients FOR UPDATE USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors delete own patients" ON patients FOR DELETE USING (auth.uid() = doctor_id);

CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER patients_updated_at BEFORE UPDATE ON patients FOR EACH ROW EXECUTE FUNCTION update_updated_at();
