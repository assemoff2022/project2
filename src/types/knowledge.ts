export type ArticleStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface WikiCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  parent_id: string | null;
  order_index: number;
  created_at: string;
}

export interface WikiArticle {
  id: string;
  title: string;
  content: string;
  category_id: string | null;
  status: ArticleStatus;
  is_published: boolean;
  requires_confirmed_status: boolean;
  created_by: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
  category?: WikiCategory;
}

export interface WikiArticleView {
  id: string;
  article_id: string;
  user_id: string | null;
  viewed_at: string;
}

export interface WikiArticleVote {
  id: string;
  article_id: string;
  user_id: string;
  is_helpful: boolean;
  created_at: string;
}
