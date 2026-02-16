INSERT INTO storage.buckets (id, name, public) VALUES ('reports', 'reports', false);

CREATE POLICY "Doctors upload reports" ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'reports' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Doctors read own reports" ON storage.objects FOR SELECT
    USING (bucket_id = 'reports' AND auth.uid()::text = (storage.foldername(name))[1]);
