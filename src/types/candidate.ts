export type CandidateStatus =
  | 'CV reçu'
  | 'À analyser'
  | 'À contacter'
  | 'Contacté'
  | 'Entretien prévu'
  | 'Absent entretien'
  | 'Entretien réalisé'
  | 'Proposé pour formation'
  | 'En formation'
  | 'Niveau insuffisant'
  | 'Refusé'
  | 'Recruté'
  | 'Actif';

export type CVSource = 'Upload' | 'Email' | 'WhatsApp' | 'Scan' | 'Interne';

export interface Candidate {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  languages: string[];
  general_experience: string | null;
  availability: string | null;
  status: CandidateStatus;
  assigned_position_id: string | null;
  source: CVSource;
  internal_notes: string | null;
  tags: string[];
  suggested_position: string | null;
  created_at: string;
  updated_at: string;
}

export interface CVFile {
  id: string;
  candidate_id: string;
  file_url: string;
  file_name: string;
  file_type: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface StatusHistoryEntry {
  id: string;
  candidate_id: string;
  old_status: string | null;
  new_status: string;
  changed_by: string;
  comment: string | null;
  created_at: string;
}
