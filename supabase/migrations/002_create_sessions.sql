CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exercise_type TEXT NOT NULL CHECK (exercise_type IN ('squats', 'suryanamaskar', 'knee_rehab', 'balance')),
    accuracy_score FLOAT DEFAULT 0 CHECK (accuracy_score >= 0 AND accuracy_score <= 100),
    repetition_count INTEGER DEFAULT 0,
    fatigue_score FLOAT DEFAULT 0 CHECK (fatigue_score >= 0 AND fatigue_score <= 100),
    respiratory_rate FLOAT DEFAULT 0,
    improvement_index FLOAT DEFAULT 0,
    duration_seconds INTEGER DEFAULT 0,
    keypoints_log JSONB,
    feedback_log JSONB,
    report_url TEXT,
    session_date TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sessions_patient_id ON sessions(patient_id);
CREATE INDEX idx_sessions_doctor_id ON sessions(doctor_id);
CREATE INDEX idx_sessions_date ON sessions(session_date DESC);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Doctors see own sessions" ON sessions FOR SELECT USING (auth.uid() = doctor_id);
CREATE POLICY "Doctors insert sessions" ON sessions FOR INSERT WITH CHECK (auth.uid() = doctor_id);
CREATE POLICY "Doctors update sessions" ON sessions FOR UPDATE USING (auth.uid() = doctor_id);
