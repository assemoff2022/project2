export type QuizScope = 'GENERAL' | 'POST_CHAT' | 'CM_POSTS' | 'CUSTOM';
export type SessionStatus = 'IN_PROGRESS' | 'WAITING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
export type ApprovalDecision = 'APPROVED' | 'REJECTED';
export type ValidationMode = 'MANUAL' | 'AUTO_SCORE' | 'HYBRID';

export interface QuestionContent {
  question: string;
  options?: string[];
  correct_answer?: number;
  expected_keywords?: string[];
  explanation?: string;
  attachments?: string[];
}

export interface QuestionBank {
  id: string;
  scope: QuizScope;
  post_id: string | null;
  level: number;
  content: QuestionContent;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuizSession {
  id: string;
  user_id: string;
  scope: QuizScope;
  post_id: string | null;
  current_level: number;
  status: SessionStatus;
  started_at: string;
  updated_at: string;
}

export interface QuizSessionItem {
  id: string;
  session_id: string;
  question_id: string;
  order_index: number;
  user_answer: Record<string, any>;
  is_correct: boolean | null;
  score: number | null;
  answered_at: string | null;
  question?: QuestionBank;
}

export interface LevelApproval {
  id: string;
  session_id: string;
  level: number;
  approved_by: string;
  decision: ApprovalDecision;
  staff_notes: string | null;
  approved_at: string;
}

export interface QuizSettings {
  id: string;
  validation_mode: ValidationMode;
  auto_approve_threshold: number;
  hybrid_threshold: number;
  questions_per_level: number;
  updated_by: string | null;
  updated_at: string;
}
