export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  errors?: Record<string, string[]>;
}

export interface SiteSetting {
  id?: number;
  title?: string;
  email?: string;
  phone?: string;
  address?: string;
  logo?: string;
  favicon?: string;
  facebook?: string;
  youtube?: string;
  linkedin?: string;
  about?: string;
  privacy_policy?: string;
  terms_conditions?: string;
  [key: string]: unknown;
}

export interface SliderItem {
  id: number;
  title?: string;
  subtitle?: string;
  description?: string;
  image?: string;
  btn_text?: string;
  btn_link?: string;
}

export interface CourseCategory {
  id: number;
  title?: string;
  name?: string;
  image?: string;
  description?: string;
}

export interface CourseItem {
  id: number;
  title?: string;
  cname?: string;
  course_name?: string;
  category_id?: number;
  duration?: string;
  fee?: string | number;
  course_fee?: string | number;
  discount_fee?: string | number;
  image?: string;
  description?: string;
  short_description?: string;
  syllabus?: string;
  IsActive?: number;
}

export interface BlogItem {
  id: number;
  heading?: string;
  title?: string;
  description?: string;
  short_description?: string;
  image?: string;
  created_at?: string;
  author?: string;
}

export interface SeminarItem {
  id: number;
  title?: string;
  topic?: string;
  date?: string;
  time?: string;
  venue?: string;
  description?: string;
  image?: string;
}

export interface InstructorItem {
  id: number;
  name?: string;
  designation?: string;
  department?: string;
  subject?: string;
  email?: string;
  phone?: string;
  image?: string;
  bio?: string;
  exprience?: string;
}

export interface GenericContentItem {
  id: number;
  title?: string;
  name?: string;
  heading?: string;
  description?: string;
  short_description?: string;
  image?: string;
  icon?: string;
  designation?: string;
  quote?: string;
  comment?: string;
  [key: string]: unknown;
}

export interface HomeData {
  settings?: SiteSetting;
  sliders?: SliderItem[];
  categories?: CourseCategory[];
  courses?: CourseItem[];
  services?: GenericContentItem[];
  products?: GenericContentItem[];
  concerns?: GenericContentItem[];
  workflows?: GenericContentItem[];
  clients?: GenericContentItem[];
  technologies?: GenericContentItem[];
  teams?: GenericContentItem[];
  reviews?: GenericContentItem[];
  success_stories?: GenericContentItem[];
  blogs?: BlogItem[];
  seminars?: SeminarItem[];
  instructors?: InstructorItem[];
  about?: GenericContentItem[];
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  roles?: Array<{ id: number; name: string }>;
}

export interface AdminDashboardData {
  total_students?: number;
  active_students?: number;
  total_courses?: number;
  total_batches?: number;
  total_income?: number;
  total_expense?: number;
  total_fees?: number;
  total_admissions?: number;
  [key: string]: unknown;
}
