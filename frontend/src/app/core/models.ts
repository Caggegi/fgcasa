export interface User {
  id: number;
  email: string;
  name: string;
  color: string;
  house_id: number | null;
}

export interface House {
  id: number;
  name: string;
  code: string;
  members: User[];
}

export interface Chore {
  id: number;
  name: string;
  description: string;
  icon: string;
  frequency_days: number;
  people_per_shift: number;
  start_date: string;
  created_by: number | null;
  participants: User[];
}

export interface Assignment {
  id: number;
  user: User;
  done: boolean;
  done_at: string | null;
}

export interface Shift {
  id: number;
  chore_id: number;
  chore_name: string;
  chore_icon: string;
  seq: number;
  period_start: string;
  period_end: string;
  assignments: Assignment[];
}

export interface SwapRequest {
  id: number;
  status: 'pending' | 'accepted' | 'expired';
  requester: User;
  target_user: User;
  chore_name: string;
  period_start: string;
  period_end: string;
  target_period_start: string;
  target_period_end: string;
  created_at: string;
  assignment_id: number;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  data: string;
  read: boolean;
  created_at: string;
}

export interface Reminder {
  id: number;
  chore_id: number | null;
  chore_name: string | null;
  days_before: number;
  time_of_day: string;
  message: string;
  enabled: boolean;
}

export interface Attachment {
  kind: 'image' | 'video' | 'audio';
  url: string;
  mime: string;
}

export interface ChatMessage {
  id: number;
  user: User;
  content: string;
  created_at: string;
  attachment?: Attachment | null;
}

export interface PollOption {
  id: number;
  text: string;
  voters: User[];
}

export interface Poll {
  id: number;
  question: string;
  is_task: boolean;
  created_at: string;
  creator: User;
  options: PollOption[];
}

export interface AdHocTask {
  id: number;
  title: string;
  done: boolean;
  created_at: string;
  user: User;
}

export interface Split {
  id: number;
  user: User;
  amount: string;
  settled: boolean;
}

export interface Expense {
  id: number;
  title: string;
  amount: string;
  category: string;
  paid_by: User | null;
  date: string;
  due_date: string | null;
  is_paid: boolean;
  notes: string;
  created_by: number | null;
  splits: Split[];
}

export interface Balance {
  from_user: User;
  to_user: User;
  amount: string;
}
