// The dashboard's metrics. To add one: add an entry here (and a source file in sources/ if it is a new kind of source).
// Each `read(dates)` returns [{ date: 'YYYY-MM-DD', value: number|null }] for the Fridays asked for.
import { certifiedTeachers } from './sources/supabase.mjs';
import { promAt } from './sources/grafana.mjs';

// Grafana data source uid for the "viewer-prom" Mimir/Prometheus data source used by both dashboards.
const PROM = process.env.GRAFANA_PROM_UID || 'viewer-prom';

// TODO(queries): copy these from the panels of tutorbot-product-overview and ta-exec-overview once the token works.
// Placeholders below are guesses and will fail until replaced.
const Q = {
  tutorActiveStudents: 'TODO_active_students_7d',
  tutorQuestionsPerStudent: 'TODO_questions_per_student_7d',
  tutorTurnsPerConversation: 'TODO_turns_per_conversation_7d',
  taActiveTeachers: 'TODO_ta_active_teachers_7d',
};

export const programmes = [
  {
    id: 'ai-literacy', name: 'AI Literacy for Teachers',
    blurb: 'A free course that trains school teachers to use AI in their teaching.',
    metrics: [
      { id: 'certified-teachers', label: 'Teachers certified', explain: 'Teachers who have completed the course and received a certificate, since the start.', format: 'int', read: certifiedTeachers },
    ],
  },
  {
    id: 'tutor-bot', name: 'Student Tutor Bot',
    blurb: 'An AI tutor students can ask questions while they study.',
    metrics: [
      { id: 'tutor-active-students', label: 'Active students', explain: 'Different students who used the tutor in the 7 days to Friday.', format: 'int', read: (d) => promAt(PROM, Q.tutorActiveStudents, d) },
      { id: 'tutor-questions-per-student', label: 'Questions per student', explain: 'Average number of questions each active student asked in the week.', format: 'dec1', read: (d) => promAt(PROM, Q.tutorQuestionsPerStudent, d) },
      { id: 'tutor-turns-per-conversation', label: 'Turns per conversation', explain: 'Average back-and-forth exchanges in one conversation with the tutor.', format: 'dec1', read: (d) => promAt(PROM, Q.tutorTurnsPerConversation, d) },
    ],
  },
  {
    id: 'teacher-bot', name: 'Teaching Assistant Bot',
    blurb: 'An AI assistant that helps teachers plan and run their lessons.',
    metrics: [
      { id: 'ta-active-teachers', label: 'Active teachers', explain: 'Different teachers who used the assistant in the 7 days to Friday.', format: 'int', read: (d) => promAt(PROM, Q.taActiveTeachers, d) },
    ],
  },
];
