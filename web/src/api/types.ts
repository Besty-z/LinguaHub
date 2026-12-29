export type ExamTrack = "CET4" | "CET6" | "IELTS";
export type SkillType =
  | "listening"
  | "speaking"
  | "reading"
  | "writing"
  | "vocabulary"
  | "combined";
export type Phase = "pre" | "post";

export interface Segment {
  position: number;
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface Option {
  key: string;
  text: string;
}

export interface Question {
  question_no: string;
  exam_track: ExamTrack;
  skill_type: SkillType;
  difficulty: string;
  question_type: string | null;
  translation: string | null;
  content_type: "objective" | "subjective" | "listening";
  prompt: string;
  passage: string | null;
  options: Option[];
  knowledge_tags: string[];
  score_value: number;
  audio_url: string | null;
  segments: Segment[];
  guiding_points: string[];
  resource_no: string | null;
  resource_title: string | null;
}

export type ResourceSource = "online" | "offline";
export type ResourceFileKind = "image" | "pdf";

export interface Resource {
  resource_no: string;
  title: string;
  summary: string;
  source_name: string;
  source_url: string | null;
  exam_tracks: string[];
  skill_types: string[];
  level_range: string | null;
  format: string;
  access_method: "link" | "hosted";
  permission_status: string;
  permission_note: string | null;
  question_count: number;
  /** online（全局资料目录）/ offline（自己上传的线下资料） */
  source: ResourceSource;
  pinned: boolean;
  /** 以下字段仅线下资料有值 */
  note: string | null;
  file_url: string | null;
  file_name: string | null;
  file_kind: ResourceFileKind | null;
  created_at: string | null;
  questions?: Question[];
}

export interface OfflineResourceInput {
  title: string;
  note?: string | null;
  skill_types?: string[];
  exam_tracks?: string[];
  file_url?: string | null;
  file_name?: string | null;
  file_kind?: ResourceFileKind | null;
}

export interface ResourceFileUploadResult {
  file_url: string;
  file_name: string;
  file_kind: ResourceFileKind;
}

export interface PracticeResult {
  attempt_no: string;
  question_no: string;
  status: string;
  is_correct: boolean | null;
  score: number | null;
  score_value: number;
  answer_key: string | null;
  explanation: string | null;
  mistake_no: string | null;
  message: string;
}

export interface WritingAiScoreDimension {
  score: number;
  evidence: string;
  suggestion: string;
}

export interface WritingAiScore {
  score_no: string;
  attempt_no: string;
  total_score: number;
  max_score: number;
  dimension_feedback: Record<"content" | "vocabulary" | "grammar" | "structure", WritingAiScoreDimension>;
  strengths: string[];
  improvements: string[];
  model_id: string;
  prompt_version: string;
  created_at: string;
}

export interface ListeningDetail {
  question: Question;
  marked_positions: number[];
  marks: { segment_position: number; note: string | null; marked_at: string }[];
}

export interface VocabularyWord {
  vocabulary_no: string;
  lemma: string;
  phonetic: string | null;
  part_of_speech: string | null;
  definitions: string[];
  examples: string[];
  source: string;
  /** 适用考试方向，例如 ["CET4", "CET6"] */
  exam_tracks: ("CET4" | "CET6" | "IELTS")[];
  /** 词频：高频 / 中频 / 低频 */
  frequency: "high" | "medium" | "low";
  saved: boolean;
  status: "new" | "reviewing" | "mastered" | null;
}

export interface MistakeQuestion extends Question {
  answer_key: string | null;
  explanation: string | null;
}

export type MistakeSource = "online" | "offline";
export type MistakeStatus = "new" | "reviewing" | "cleared";

export interface Mistake {
  mistake_no: string;
  /** online（练习/测评答错自动收录）/ offline（手动记录纸面错题） */
  source: MistakeSource;
  status: MistakeStatus;
  wrong_count: number;
  last_reviewed_at: string | null;
  created_at: string;
  /** 以下字段仅线下错题有值 */
  title: string | null;
  skill_type: SkillType | null;
  note: string | null;
  photo_url: string | null;
  /** 置顶的错题排在列表最前 */
  pinned: boolean;
  /** 线上错题带题库题目；线下错题没有题目 */
  question: MistakeQuestion | null;
}

export interface OfflineMistakeInput {
  title: string;
  skill_type: string;
  note?: string | null;
  photo_url?: string | null;
}

export interface PhotoUploadResult {
  photo_url: string;
}

export interface MistakeRetryResult {
  mistake_no: string;
  status: string;
  is_correct: boolean;
  answer_key: string | null;
  explanation: string | null;
  message: string;
}

export interface Blueprint {
  blueprint_no: string;
  title: string;
  exam_track: ExamTrack;
  version: string;
  skill_type: SkillType;
  question_count: number;
  total_points: number;
  duration_minutes: number;
  rubric_version: string;
  form_variants: string[];
}

export interface AssessmentQuestion extends Question {
  position: number;
  points: number;
}

export interface SkillScore {
  skill_type: string;
  score: number;
  max_score: number;
  scale_id: string;
}

export interface AttemptSummary {
  test_attempt_no: string;
  phase: Phase;
  status: string;
  total_score: number;
  max_total: number;
  scale_id: string;
  rubric_version: string;
  submitted_at: string | null;
  skills: SkillScore[];
  pending_skills: string[];
}

export interface AttemptAnswer {
  question_no: string;
  position: number;
  skill_type: string;
  prompt: string;
  options: Option[];
  points: number;
  answer: string | null;
  answer_key: string | null;
  is_correct: boolean | null;
  explanation: string | null;
  content_type: string;
}

export interface AttemptResult extends AttemptSummary {
  answers: AttemptAnswer[];
}

export interface AssessmentForm {
  blueprint: Blueprint;
  form_no: string;
  variant: string;
  phase: Phase;
  duration_minutes: number;
  questions: AssessmentQuestion[];
  latest_attempt: AttemptSummary | null;
  notice: string;
}

export interface Progress {
  exam_track: ExamTrack;
  scale_id: string;
  pre: AttemptSummary | null;
  post: AttemptSummary | null;
  delta: {
    comparable?: boolean;
    reason?: string;
    total_delta?: number;
    skills?: Record<string, { pre: number; post: number; delta: number }>;
  };
  pending_skills: string[];
  notice: string;
}

export interface ExternalResult {
  result_no: string;
  exam_track: ExamTrack;
  exam_date: string;
  total_score: number;
  scale_id: string;
  evidence_ref: string | null;
  note: string | null;
  created_at: string;
}
