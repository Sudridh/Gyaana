-- =============================================================================
-- Gyaana Supabase PostgreSQL Setup: pgvector + Row Level Security (RLS)
-- Apply AFTER running Alembic migrations on your Supabase project.
-- Never expose SUPABASE_SERVICE_ROLE_KEY to any frontend client.
-- =============================================================================

-- Enable pgvector extension (supported on Supabase PostgreSQL)
CREATE EXTENSION IF NOT EXISTS vector;

-- Optional vector column for native pgvector indexing when running on Supabase.
-- The backend stores portable JSON embeddings in knowledge_chunks.embedding_json
-- and can also sync them to a pgvector column for large-scale semantic retrieval.
ALTER TABLE IF EXISTS knowledge_chunks
    ADD COLUMN IF NOT EXISTS embedding_vec vector(768);

CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_embedding_vec_hnsw
    ON knowledge_chunks
    USING hnsw (embedding_vec vector_cosine_ops);

-- =============================================================================
-- Shared Curriculum Tables: Authenticated read-only access
-- =============================================================================
ALTER TABLE curriculum_grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE curriculum_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'curriculum_grades',
        'subjects',
        'chapters',
        'topics',
        'learning_objectives',
        'curriculum_documents',
        'knowledge_chunks'
    ]
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I_read_all ON %I', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY %I_read_all ON %I FOR SELECT TO authenticated USING (true)',
            tbl, tbl
        );
    END LOOP;
END $$;

-- =============================================================================
-- Private Student Tables: Strict owner-only isolation via auth.uid()
-- =============================================================================
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE answer_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE topic_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_recommendations ENABLE ROW LEVEL SECURITY;

-- students
DROP POLICY IF EXISTS students_owner_all ON students;
CREATE POLICY students_owner_all ON students
    FOR ALL TO authenticated
    USING (auth_user_id = auth.uid())
    WITH CHECK (auth_user_id = auth.uid());

-- student_subjects
DROP POLICY IF EXISTS student_subjects_owner_all ON student_subjects;
CREATE POLICY student_subjects_owner_all ON student_subjects
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- conversations
DROP POLICY IF EXISTS conversations_owner_all ON conversations;
CREATE POLICY conversations_owner_all ON conversations
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- messages
DROP POLICY IF EXISTS messages_owner_all ON messages;
CREATE POLICY messages_owner_all ON messages
    FOR ALL TO authenticated
    USING (
        conversation_id IN (
            SELECT c.id FROM conversations c
            JOIN students s ON s.id = c.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    )
    WITH CHECK (
        conversation_id IN (
            SELECT c.id FROM conversations c
            JOIN students s ON s.id = c.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    );

-- assessments
DROP POLICY IF EXISTS assessments_owner_all ON assessments;
CREATE POLICY assessments_owner_all ON assessments
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- questions
DROP POLICY IF EXISTS questions_owner_all ON questions;
CREATE POLICY questions_owner_all ON questions
    FOR ALL TO authenticated
    USING (
        assessment_id IN (
            SELECT a.id FROM assessments a
            JOIN students s ON s.id = a.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    )
    WITH CHECK (
        assessment_id IN (
            SELECT a.id FROM assessments a
            JOIN students s ON s.id = a.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    );

-- answer_options
DROP POLICY IF EXISTS answer_options_owner_all ON answer_options;
CREATE POLICY answer_options_owner_all ON answer_options
    FOR ALL TO authenticated
    USING (
        question_id IN (
            SELECT q.id FROM questions q
            JOIN assessments a ON a.id = q.assessment_id
            JOIN students s ON s.id = a.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    )
    WITH CHECK (
        question_id IN (
            SELECT q.id FROM questions q
            JOIN assessments a ON a.id = q.assessment_id
            JOIN students s ON s.id = a.student_id
            WHERE s.auth_user_id = auth.uid()
        )
    );

-- student_answers
DROP POLICY IF EXISTS student_answers_owner_all ON student_answers;
CREATE POLICY student_answers_owner_all ON student_answers
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- assessment_results
DROP POLICY IF EXISTS assessment_results_owner_all ON assessment_results;
CREATE POLICY assessment_results_owner_all ON assessment_results
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- topic_performance
DROP POLICY IF EXISTS topic_performance_owner_all ON topic_performance;
CREATE POLICY topic_performance_owner_all ON topic_performance
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );

-- learning_recommendations
DROP POLICY IF EXISTS learning_recommendations_owner_all ON learning_recommendations;
CREATE POLICY learning_recommendations_owner_all ON learning_recommendations
    FOR ALL TO authenticated
    USING (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    )
    WITH CHECK (
        student_id IN (SELECT id FROM students WHERE auth_user_id = auth.uid())
    );
