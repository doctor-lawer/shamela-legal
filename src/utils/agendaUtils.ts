import {
  AgendaData,
  AgendaTask,
  CaseStatus,
  CourtSession,
  DeadlineRuleId,
  FeeTransaction,
  JudicialCase,
  StatutoryDeadline,
} from '../types/agenda';

export interface DeadlineRuleMeta {
  id: DeadlineRuleId;
  label: string;
  defaultDays: number;
  legalBasis: string;
}

export const DEADLINE_RULES: DeadlineRuleMeta[] = [
  {
    id: 'civil_appeal_40',
    label: 'استئناف الأحكام المدنية والتجارية',
    defaultDays: 40,
    legalBasis: '40 يوماً من تاريخ صدور الحكم الحضوري أو إعلان الغيابي',
  },
  {
    id: 'summary_appeal_15',
    label: 'استئناف الأمور المستعجلة',
    defaultDays: 15,
    legalBasis: '15 يوماً من تاريخ صدور الحكم المستعجل أو إعلانه',
  },
  {
    id: 'cassation_60',
    label: 'الطعن بالنقض (مدني / جنائي)',
    defaultDays: 60,
    legalBasis: '60 يوماً من تاريخ صدور الحكم الاستئنافي النهائي',
  },
  {
    id: 'admin_appeal_60',
    label: 'الطعن أمام القضاء الإداري / مجلس الدولة',
    defaultDays: 60,
    legalBasis: '60 يوماً من تاريخ النشر أو الإعلان أو العلم اليقيني بالقرار',
  },
  {
    id: 'grievance_60',
    label: 'التظلم الإداري الوجوبي',
    defaultDays: 60,
    legalBasis: '60 يوماً سابقة على رفع دعوى الإلغاء في المنازعات الإدارية',
  },
  {
    id: 'misdemeanor_opp_10',
    label: 'المعارضة في أحكام الجنح الغيابية',
    defaultDays: 10,
    legalBasis: '10 أيام تالية لإعلان المتهم بالحكم الغيابي',
  },
  {
    id: 'criminal_appeal_10',
    label: 'استئناف أحكام الجنح',
    defaultDays: 10,
    legalBasis: '10 أيام من تاريخ النطق بالحكم الحضوري أو الفصل في المعارضة',
  },
  {
    id: 'labor_appeal_40',
    label: 'استئناف الدعاوى العمالية والأحوال الشخصية',
    defaultDays: 40,
    legalBasis: '40 يوماً وفق القواعد العامة للمرافعات',
  },
  {
    id: 'custom',
    label: 'ميعاد قانوني مخصص بالأيام',
    defaultDays: 30,
    legalBasis: 'احتساب ميعاد إجرائي مخصص وفق قرار المحكمة أو العقد',
  },
];

export const COMMON_COURT_DECISIONS: string[] = [
  'تأجيل لإعادة الإعلان وتقديم أصل الصحيفة',
  'تأجيل للاطلاع وتقديم المذكرات والمستندات',
  'تأجيل لورود تقرير مكتب الخبراء',
  'تأجيل لسماع أقوال الشهود والتحقيق',
  'تأجيل لسداد الأمانة واستكمال الإجراءات',
  'حجز الدعوى للحكم مع التصريح بتقديم مذكرات',
  'إحالة لدائرة أخرى للاختصاص',
  'إصدار حكم تمهيدي بندب خبير',
  'صدور حكم فاصل في الموضوع',
];

/** Returns local YYYY-MM-DD string */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

/** Add days safely to YYYY-MM-DD string using UTC noon to avoid DST drift */
export function addDaysToISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

/** Difference in whole calendar days: targetISO - baseISO */
export function diffDaysISO(targetISO: string, baseISO: string = getTodayISO()): number {
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [by, bm, bd] = baseISO.split('-').map(Number);
  const tUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const bUtc = Date.UTC(by, (bm || 1) - 1, bd || 1);
  return Math.round((tUtc - bUtc) / (1000 * 60 * 60 * 24));
}

export interface DeadlineCalculationResult {
  dueDate: string;
  totalDays: number;
  extendedFromWeekend: boolean;
  originalDayName: string;
  finalDayName: string;
}

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function getArabicWeekday(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  return ARABIC_WEEKDAYS[dt.getUTCDay()];
}

export function formatArabicDate(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = getArabicWeekday(isoDate);
  const monthName = ARABIC_MONTHS[(m || 1) - 1] || '';
  return `${weekday} ${d} ${monthName} ${y}`;
}

export function formatArabicMonthYear(year: number, monthIndex0: number): string {
  return `${ARABIC_MONTHS[monthIndex0] || ''} ${year}`;
}

/**
 * Calculates statutory deadline date.
 * Optionally shifts forward if final day falls on Friday (day 5), in accordance with Arab procedural codes.
 */
export function calculateStatutoryDeadline(
  triggerDate: string,
  baseDays: number,
  distanceDays: number = 0,
  extendOnFriday: boolean = true
): DeadlineCalculationResult {
  const safeBase = Math.max(1, Math.floor(baseDays));
  const safeDist = Math.max(0, Math.floor(distanceDays));
  const totalDays = safeBase + safeDist;
  let dueDate = addDaysToISO(triggerDate, totalDays);

  const [y, m, d] = dueDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const originalDayIndex = dt.getUTCDay();
  const originalDayName = ARABIC_WEEKDAYS[originalDayIndex];

  let extendedFromWeekend = false;
  if (extendOnFriday && originalDayIndex === 5) {
    // Shift Friday -> Saturday (next working court day)
    dueDate = addDaysToISO(dueDate, 1);
    extendedFromWeekend = true;
  }

  return {
    dueDate,
    totalDays,
    extendedFromWeekend,
    originalDayName,
    finalDayName: getArabicWeekday(dueDate),
  };
}

export type UrgencyLevel = 'completed' | 'overdue' | 'today' | 'urgent' | 'upcoming';

export interface UrgencyInfo {
  level: UrgencyLevel;
  daysLeft: number;
  label: string;
}

export function getDeadlineUrgency(
  deadline: Pick<StatutoryDeadline, 'dueDate' | 'completed'>,
  referenceDate: string = getTodayISO()
): UrgencyInfo {
  if (deadline.completed) {
    return { level: 'completed', daysLeft: 0, label: 'مُنجز' };
  }
  const daysLeft = diffDaysISO(deadline.dueDate, referenceDate);
  if (daysLeft < 0) {
    return {
      level: 'overdue',
      daysLeft,
      label: `منقضي منذ ${Math.abs(daysLeft)} يوم`,
    };
  }
  if (daysLeft === 0) {
    return { level: 'today', daysLeft: 0, label: 'ينتهي اليوم' };
  }
  if (daysLeft <= 5) {
    return {
      level: 'urgent',
      daysLeft,
      label: daysLeft === 1 ? 'غداً (آخر يوم)' : `متبقي ${daysLeft} أيام`,
    };
  }
  return {
    level: 'upcoming',
    daysLeft,
    label: `متبقي ${daysLeft} يوم`,
  };
}

export interface RolloverParams {
  sessionId: string;
  decision: string;
  nextSessionDate?: string;
  nextRequiredAction?: string;
  nextCaseStatus: CaseStatus;
  reservedForJudgment?: boolean;
  createFollowUpTask?: boolean;
  taskTitle?: string;
}

/**
 * Pure state transition for rolling over / adjourning a court session.
 * Marks current session with court decision, optionally creates the next hearing session,
 * updates the parent case status, and optionally inserts a follow-up task.
 */
export function applySessionRollover(
  agenda: AgendaData,
  params: RolloverParams,
  nowTimestamp: number = Date.now()
): AgendaData {
  const targetSession = agenda.sessions.find(s => s.id === params.sessionId);
  if (!targetSession) return agenda;

  const isFinal =
    params.nextCaseStatus === 'منتهية' || params.nextCaseStatus === 'محكوم فيها';

  const updatedSessions: CourtSession[] = agenda.sessions.map(s => {
    if (s.id !== params.sessionId) return s;
    return {
      ...s,
      decision: params.decision.trim(),
      nextSessionDate: params.nextSessionDate || undefined,
      status: params.reservedForJudgment
        ? 'محجوزة للحكم'
        : isFinal
        ? 'محكوم فيها'
        : 'منعقدة / مؤجلة',
    };
  });

  if (params.nextSessionDate && !isFinal) {
    const nextSession: CourtSession = {
      id: `sess-${nowTimestamp}`,
      caseId: targetSession.caseId,
      sessionDate: params.nextSessionDate,
      sessionTime: targetSession.sessionTime || '09:00',
      courtName: targetSession.courtName,
      circuit: targetSession.circuit,
      hall: targetSession.hall,
      requiredAction:
        params.nextRequiredAction?.trim() ||
        (params.reservedForJudgment ? 'النطق بالحكم' : 'متابعة تنفيذ قرار المحكمة'),
      status: params.reservedForJudgment ? 'محجوزة للحكم' : 'قادمة',
      assignedLawyer: targetSession.assignedLawyer,
      createdAt: nowTimestamp,
    };
    updatedSessions.unshift(nextSession);
  }

  const updatedCases: JudicialCase[] = agenda.cases.map(c =>
    c.id === targetSession.caseId
      ? { ...c, status: params.nextCaseStatus, updatedAt: nowTimestamp }
      : c
  );

  let updatedTasks: AgendaTask[] = agenda.tasks;
  if (params.createFollowUpTask && params.nextSessionDate) {
    const dueDate = addDaysToISO(params.nextSessionDate, -2);
    const parentCase = agenda.cases.find(c => c.id === targetSession.caseId);
    const newTask: AgendaTask = {
      id: `task-${nowTimestamp}`,
      caseId: targetSession.caseId,
      title:
        params.taskTitle?.trim() ||
        `تجهيز (${params.nextRequiredAction || params.decision}) - دعوى ${parentCase?.caseNumber || ''}/${parentCase?.caseYear || ''}`,
      category: 'مذكرة',
      dueDate,
      priority: 'عاجل',
      completed: false,
      assignedTo: targetSession.assignedLawyer,
      createdAt: nowTimestamp,
    };
    updatedTasks = [newTask, ...agenda.tasks];
  }

  return {
    ...agenda,
    cases: updatedCases,
    sessions: updatedSessions,
    tasks: updatedTasks,
  };
}

export interface CaseFinancialSummary {
  agreedFees: number;
  paidFees: number;
  remainingFees: number;
  expenses: number;
}

export function computeCaseFinancials(
  caseItem: Pick<JudicialCase, 'id' | 'agreedFees'>,
  transactions: FeeTransaction[]
): CaseFinancialSummary {
  const caseTx = transactions.filter(t => t.caseId === caseItem.id);
  const paidFees = caseTx
    .filter(t => t.type === 'دفعة أتعاب')
    .reduce((acc, t) => acc + t.amount, 0);
  const expenses = caseTx
    .filter(t => t.type === 'مصروفات قضائية')
    .reduce((acc, t) => acc + t.amount, 0);
  const agreedFees = Number(caseItem.agreedFees) || 0;
  return {
    agreedFees,
    paidFees,
    remainingFees: Math.max(0, agreedFees - paidFees),
    expenses,
  };
}

export function computeAgendaFinancialTotals(
  cases: JudicialCase[],
  transactions: FeeTransaction[]
): CaseFinancialSummary {
  const agreedFees = cases.reduce((sum, c) => sum + (Number(c.agreedFees) || 0), 0);
  const paidFees = transactions
    .filter(t => t.type === 'دفعة أتعاب')
    .reduce((sum, t) => sum + t.amount, 0);
  const expenses = transactions
    .filter(t => t.type === 'مصروفات قضائية')
    .reduce((sum, t) => sum + t.amount, 0);
  return {
    agreedFees,
    paidFees,
    remainingFees: Math.max(0, agreedFees - paidFees),
    expenses,
  };
}

export interface CalendarCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  sessionsCount: number;
  deadlinesCount: number;
}

/** Builds a Saturday-start (typical Arab legal calendar) 42-cell month grid */
export function buildArabicMonthGrid(
  year: number,
  monthIndex0: number,
  sessions: CourtSession[],
  deadlines: StatutoryDeadline[]
): CalendarCell[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1, 12, 0, 0));
  // Convert JS getUTCDay() (0=Sun..6=Sat) -> Saturday=0, Sunday=1..Friday=6
  const startOffset = (firstDay.getUTCDay() + 1) % 7;

  const sessionMap = new Map<string, number>();
  for (const s of sessions) {
    if (s.status !== 'مشطوبة') {
      sessionMap.set(s.sessionDate, (sessionMap.get(s.sessionDate) || 0) + 1);
    }
  }

  const deadlineMap = new Map<string, number>();
  for (const d of deadlines) {
    if (!d.completed) {
      deadlineMap.set(d.dueDate, (deadlineMap.get(d.dueDate) || 0) + 1);
    }
  }

  const gridStart = new Date(firstDay);
  gridStart.setUTCDate(firstDay.getUTCDate() - startOffset);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(gridStart);
    dt.setUTCDate(gridStart.getUTCDate() + i);
    const iso = toISODate(
      new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate())
    );
    cells.push({
      isoDate: iso,
      dayNumber: dt.getUTCDate(),
      inCurrentMonth: dt.getUTCMonth() === monthIndex0,
      sessionsCount: sessionMap.get(iso) || 0,
      deadlinesCount: deadlineMap.get(iso) || 0,
    });
  }
  return cells;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(amount);
}
