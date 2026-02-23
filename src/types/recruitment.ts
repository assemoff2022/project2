export type ParticipantStatus = 'REGISTERED' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
export type RecruitmentStage = 'NEW' | 'SCREENING' | 'INTERVIEW' | 'TEST' | 'OFFER' | 'HIRED' | 'REJECTED';

export interface TrainingCalendar {
  id: string;
  training_id: string | null;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  max_participants: number;
  location: string | null;
  is_online: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarParticipant {
  id: string;
  calendar_id: string;
  user_id: string;
  status: ParticipantStatus;
  registered_at: string;
}

export interface RecruitmentPipeline {
  id: string;
  candidate_id: string;
  stage: RecruitmentStage;
  notes: string | null;
  changed_by: string | null;
  changed_at: string;
}

export interface InvitationToken {
  id: string;
  token: string;
  email: string;
  role_system: string;
  user_status: string;
  assigned_position_id: string | null;
  created_by: string;
  expires_at: string;
  used_at: string | null;
  used_by: string | null;
  created_at: string;
}
