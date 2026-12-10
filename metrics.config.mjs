// The dashboard's metrics. To add one: add an entry here (and a source file in sources/ if it is a new kind of source).
// Each `read(dates)` returns [{ date: 'YYYY-MM-DD', value: number|null }] for the Fridays asked for.
import { certifiedTeachers } from './sources/supabase.mjs';
import { botMetrics } from './sources/grafana.mjs';
import * as hf from './sources/huggingface.mjs';

// Same filters as the Grafana dashboards (tutorbot-product-overview and ta-exec-overview), production only.
const tutor = botMetrics('{service_name="tutorbot-agent", deployment_environment="prod"}');
const NOT_TEST = 'session_kind!~"dev-client|probe|demo-room.*|tutor_probe.*" | room!~"dev-client|probe|demo-room.*|tutor_probe.*"';
// Same stream and filters as the updated ta-exec-overview dashboard (both service names), production only.
const assistant = botMetrics('{service_name=~"teachers-assistant-agent|vihaan-agent"} | deploy_env="prod"', NOT_TEST);

export const programmes = [
  {
    id: 'ai-literacy', name: 'AI Literacy for Teachers', icon: 'cap',
    blurb: 'A free course that trains school teachers to use AI in their teaching.',
    metrics: [
      { id: 'certified-teachers', label: 'Teachers certified', explain: 'Teachers who have completed the course and received a certificate, since the start.', format: 'int', read: certifiedTeachers, hero: true, goal: 1000000, goalLabel: '10 lakh teachers by December 2027' },
    ],
  },
  {
    id: 'tutor-bot', name: 'Student Tutor Bot', icon: 'chat',
    blurb: 'An AI tutor students can ask questions while they study.',
    metrics: [
      { id: 'tutor-active-students', label: 'Active students', explain: 'Different students who asked the tutor at least one question in the 7 days to Friday.', format: 'int', read: tutor.activeUsers },
      { id: 'tutor-questions-per-student', label: 'Questions per student', explain: 'Questions asked in the 7 days to Friday, divided by the students who asked them.', format: 'dec1', read: tutor.questionsPerUser },
      { id: 'tutor-turns-per-conversation', label: 'Turns per conversation', explain: 'Average number of questions in one conversation with the tutor, over the 7 days to Friday.', format: 'dec1', read: tutor.turnsPerConversation },
    ],
  },
  {
    id: 'teacher-bot', name: 'Teaching Assistant', icon: 'spark',
    blurb: 'An AI assistant that helps teachers plan and run their lessons.',
    metrics: [
      { id: 'ta-active-teachers', label: 'Active teachers', explain: 'Different teachers who asked the assistant at least one question in the 7 days to Friday.', format: 'int', read: assistant.activeUsers },
      { id: 'ta-questions-per-teacher', label: 'Questions per teacher', explain: 'Questions asked in the 7 days to Friday, divided by the teachers who asked them.', format: 'dec1', read: assistant.questionsPerUser },
      { id: 'ta-turns-per-conversation', label: 'Turns per conversation', explain: 'Average number of questions in one conversation with the assistant, over the 7 days to Friday.', format: 'dec1', read: assistant.turnsPerConversation },
    ],
  },
  {
    id: 'open-models', name: 'Open AI models on Hugging Face', icon: 'cube',
    blurb: 'Speech, translation and reading models for Indian languages that anyone can download and build on.',
    details: hf.modelList,
    metrics: [
      { id: 'hf-downloads-all', label: 'Downloads since launch', explain: 'Total downloads of all our public models on Hugging Face, since each was published.', format: 'int', read: hf.downloadsAllTime },
      { id: 'hf-downloads-30d', label: 'Downloads in the last 30 days', explain: 'Downloads of all our public models in the 30 days to Friday: how much they are used right now.', format: 'int', read: hf.downloads30d },
      { id: 'hf-likes', label: 'Likes', explain: 'Likes our models have received from people on Hugging Face, in total.', format: 'int', read: hf.likes },
    ],
  },
];
