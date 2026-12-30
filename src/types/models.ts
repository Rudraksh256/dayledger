export type NavTab =
  | 'home'
  | 'habits'
  | 'attendance'
  | 'money'
  | 'split'
  | 'notes'
  | 'squad'
  | 'reports'
  | 'settings'
  | 'admin';

export type HabitFrequency = 'daily' | 'weekdays' | 'times_per_week';
export type HabitKind = 'boolean' | 'count';
export type HabitLogStatus = 'done' | 'skipped';

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  kind: HabitKind;
  target_count: number;
  unit?: string;
  frequency: HabitFrequency;
  weekdays: number[]; // 0=Sun..6=Sat
  times_per_week?: number;
  color: string;
  notes?: string;
  reminder_time?: string;
  archived: boolean;
  deleted_at?: string | null;
  created_at: string;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  log_date: string; // YYYY-MM-DD
  status: HabitLogStatus;
  count: number;
  note?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'cancelled' | 'holiday';

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  code?: string;
  teacher_name?: string;
  color: string;
  target_pct: number; // 1..100 integer
  initial_attended: number;
  initial_total: number;
  semester_end_date?: string;
  archived: boolean;
  deleted_at?: string | null;
}

export interface TimetableSlot {
  id: string;
  subject_id: string;
  weekday: number; // 0=Sun..6=Sat
  start_time: string; // HH:MM
  end_time: string;
  room?: string;
}

export interface AttendanceLog {
  id: string;
  subject_id: string;
  timetable_slot_id?: string;
  class_date: string; // YYYY-MM-DD
  slot_index: number;
  status: AttendanceStatus;
  note?: string;
}

export type TxnType = 'income' | 'expense';
export type PaymentMode = 'cash' | 'upi' | 'card' | 'other';
export type TxnSource = 'manual' | 'recurring' | 'group_split';

export interface Transaction {
  id: string;
  user_id: string;
  type: TxnType;
  amount_paise: number;
  txn_date: string; // YYYY-MM-DD
  category_name: string;
  mode: PaymentMode;
  description: string;
  note?: string;
  source_type: TxnSource;
  source_ref_id?: string;
  deleted_at?: string | null;
  created_at: string;
}

export interface Budget {
  id: string;
  month: string; // YYYY-MM-01
  category_name: string | null; // null = overall monthly budget
  limit_paise: number;
}

export type RecurringCadence = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  type: TxnType;
  amount_paise: number;
  category_name: string;
  mode: PaymentMode;
  description: string;
  cadence: RecurringCadence;
  next_run_date: string;
  active: boolean;
}

export type LoanDirection = 'lent' | 'borrowed';

export interface LoanRepayment {
  id: string;
  loan_id: string;
  amount_paise: number;
  repaid_date: string;
  mode: PaymentMode;
  note?: string;
}

export interface Loan {
  id: string;
  direction: LoanDirection;
  person_name: string;
  principal_paise: number;
  loan_date: string;
  due_date?: string;
  note?: string;
  settled: boolean;
  deleted_at?: string | null;
  repayments: LoanRepayment[];
}

export type SplitMethod = 'equal' | 'exact' | 'percentage' | 'shares';
export type SettlementStatus = 'pending' | 'confirmed' | 'rejected';

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string | null; // null = placeholder friend
  display_name: string;
  upi_id?: string;
  role: 'admin' | 'member';
}

export interface GroupExpensePayer {
  member_id: string;
  amount_paise: number;
}

export interface GroupExpenseShare {
  member_id: string;
  share_paise: number;
  split_value?: number;
}

export interface GroupComment {
  id: string;
  expense_id: string;
  author_member_id: string;
  body: string;
  created_at: string;
}

export interface GroupReceipt {
  id: string;
  expense_id: string;
  name: string;
  data_url?: string; // local preview in offline/demo mode
  storage_path?: string;
  created_at: string;
}

export interface GroupExpense {
  id: string;
  group_id: string;
  description: string;
  total_paise: number;
  expense_date: string;
  category_name: string;
  split_method: SplitMethod;
  note?: string;
  payers: GroupExpensePayer[];
  shares: GroupExpenseShare[];
  comments: GroupComment[];
  receipts: GroupReceipt[];
  created_by: string;
  updated_at: string;
}

export interface GroupSettlement {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_paise: number;
  settled_date: string;
  status: SettlementStatus;
  note?: string;
  created_by: string;
  confirmed_at?: string;
}

export interface GroupActivity {
  id: string;
  group_id: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

export interface SplitGroup {
  id: string;
  name: string;
  kind: 'hostel' | 'trip' | 'project' | 'other';
  currency: string;
  simplify_debts: boolean;
  invite_token: string;
  members: GroupMember[];
  expenses: GroupExpense[];
  settlements: GroupSettlement[];
  activity: GroupActivity[];
}

export interface UserSettings {
  theme: 'light' | 'dark' | 'system';
  currency: string;
  week_start: 0 | 1; // 1 = Monday, 0 = Sunday
  pin_hash: string | null;
  pin_salt: string | null;
  notify_classes: boolean;
  notify_habits: boolean;
  notify_budgets: boolean;
  notify_dues: boolean;
  reminder_habit_time: string;
  display_name: string;
  pronouns?: 'he' | 'she' | 'they';
}

export interface OutboxMutation {
  id: string;
  idempotency_key: string;
  table: string;
  op: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  created_at: string;
}

export interface AllowedEmail {
  email: string;
  is_admin: boolean;
  note?: string;
  created_at: string;
}

export interface TrashItem {
  id: string;
  entity: 'habit' | 'subject' | 'transaction' | 'loan' | 'note' | 'challenge' | 'todo';
  label: string;
  deleted_at: string;
  snapshot?: unknown;
}

export interface NoteItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  category: string;
  color: string;
  pinned: boolean;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface XpConfig {
  habit_xp: number;
  habit_daily_cap: number;
  all_habits_bonus_xp: number;
  all_habits_min_count: number;
  class_xp: number;
  class_daily_cap: number;
  expense_xp: number;
  expense_daily_cap: number;
  streak_7_xp: number;
}

export interface XpLevel {
  level: number;
  title: string;
  min_xp: number;
  badge_color: string;
}

export type XpActionType = 'habit' | 'all_habits_bonus' | 'class' | 'expense' | 'streak_7';

export interface XpEvent {
  id: string;
  action_type: XpActionType;
  source_ref_id: string;
  event_date: string;
  xp_amount: number;
  reason: string;
  created_at: string;
}

export interface SquadMemberProfile {
  user_id: string;
  display_name: string;
  total_xp: number;
  weekly_xp: number;
  leaderboard_opt_in: boolean;
}

export interface ChallengeRule {
  id: string;
  label: string;
}

export interface Challenge {
  id: string;
  title: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  rules: ChallengeRule[];
  // logs[isoDate][ruleId] = 'done' | 'missed'
  logs: Record<string, Record<string, 'done' | 'missed'>>;
  created_at: string;
}

export interface TodoItem {
  id: string;
  user_id?: string;
  text: string;
  done: boolean;
  priority: 'low' | 'medium' | 'high';
  due_date?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface AppData {
  settings: UserSettings;
  habits: Habit[];
  habitLogs: HabitLog[];
  subjects: Subject[];
  timetable: TimetableSlot[];
  attendanceLogs: AttendanceLog[];
  transactions: Transaction[];
  budgets: Budget[];
  recurringRules: RecurringRule[];
  loans: Loan[];
  groups: SplitGroup[];
  trash: TrashItem[];
  allowedEmails: AllowedEmail[];
  xpConfig: XpConfig;
  xpLevels: XpLevel[];
  xpEvents: XpEvent[];
  leaderboardOptIn: boolean;
  squadProfiles: SquadMemberProfile[];
  notes: NoteItem[];
  challenges: Challenge[];
  todos?: TodoItem[];
}
