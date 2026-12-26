export interface User {
  id: number;
  name: string;
  email: string;
  university: string;
  major: string;
  academic_year: string;
  gpa: number;
  daily_goal_hours: number;
  plan: 'free' | 'pro' | 'campus';
  role: 'student' | 'admin';
  personal_bio?: string;
  theme: 'dark' | 'light';
  streak_days: number;
  created_at: string;
}

export interface Course {
  id: number;
  code: string;
  name: string;
  color: string;
  instructor: string;
  credits: number;
}

export interface Assignment {
  id: number;
  course_code: string;
  title: string;
  description: string;
  due_date: string;
  status: 'todo' | 'in_progress' | 'review' | 'completed';
  progress: number;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
}

export interface ExamTopic {
  label: string;
  done: boolean;
}

export interface Exam {
  id: number;
  course_code: string;
  title: string;
  exam_date: string;
  location: string;
  syllabus: string;
  readiness: number;
  topics: ExamTopic[];
}

export interface ScheduleClass {
  id: number;
  course_code: string;
  course_name: string;
  day_of_week: number; // 0=Sun..6=Sat
  start_time: string;
  end_time: string;
  location: string;
  instructor: string;
  color: string;
  class_type: string;
}

export interface Note {
  id: number;
  course_code: string;
  title: string;
  content: string;
  tags: string[];
  is_pinned: number;
  updated_at: string;
}

export interface StudyLog {
  id: number;
  course_code: string;
  date: string;
  hours: number;
  focus_score: number;
  session_type: string;
}

export interface AiConversation {
  id: number;
  title: string;
  mode: string;
  pinned: number;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant';
  content: string;
  context_label?: string;
  created_at: string;
}

export interface WorkspaceData {
  courses: Course[];
  assignments: Assignment[];
  exams: Exam[];
  schedule: ScheduleClass[];
  notes: Note[];
  studyLogs: StudyLog[];
  conversations: AiConversation[];
}

export type AiMode = 'explainer' | 'tutor' | 'coder' | 'quiz' | 'summarizer';
