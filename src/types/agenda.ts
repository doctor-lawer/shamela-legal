export type CourtDegree =
  | 'جزئي'
  | 'ابتدائي'
  | 'استئناف'
  | 'نقض'
  | 'مجلس الدولة / إداري'
  | 'اقتصادي'
  | 'أسرة'
  | 'عمالي'
  | 'جنح / جنايات';

export type CaseStatus =
  | 'متداولة'
  | 'محجوزة للحكم'
  | 'موقوفة'
  | 'طعن'
  | 'محكوم فيها'
  | 'منتهية';

export type SessionStatus =
  | 'قادمة'
  | 'منعقدة / مؤجلة'
  | 'محجوزة للحكم'
  | 'محكوم فيها'
  | 'مشطوبة';

export type DeadlineRuleId =
  | 'civil_appeal_40'
  | 'summary_appeal_15'
  | 'cassation_60'
  | 'admin_appeal_60'
  | 'grievance_60'
  | 'misdemeanor_opp_10'
  | 'criminal_appeal_10'
  | 'labor_appeal_40'
  | 'custom';

export interface LegalClient {
  id: string;
  name: string;
  phone: string;
  address?: string;
  nationalId?: string;
  poaNumber?: string; // رقم التوكيل
  poaOffice?: string; // مكتب التوثيق
  poaType?: 'عام قضايا' | 'خاص' | 'رسمي شامل';
  notes?: string;
  createdAt: number;
}

export interface JudicialCase {
  id: string;
  caseNumber: string; // مثال: 4821
  caseYear: string;   // مثال: 2025
  courtDegree: CourtDegree;
  courtName: string;  // مثال: محكمة استئناف القاهرة
  circuit: string;    // مثال: الدائرة 14 مدني
  hall?: string;      // القاعة / الدور
  subject: string;    // موضوع الدعوى
  clientId?: string;
  clientName: string;
  clientRole: string; // مدعي / مدعى عليه / مستأنف / طاعن / متهم / مجني عليه
  opponentName: string;
  opponentCounsel?: string;
  assignedLawyer?: string; // المحامي الحاضر / المسؤول
  status: CaseStatus;
  agreedFees: number;
  linkedBookIds?: string[]; // مراجع مرتبطة من المكتبة الشاملة
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CourtSession {
  id: string;
  caseId: string;
  sessionDate: string;      // YYYY-MM-DD
  sessionTime?: string;     // HH:mm
  courtName: string;
  circuit: string;
  hall?: string;
  requiredAction: string;   // المطلوب في الجلسة (إعلان / تقديم مذكرة / مرافعة / سماع شهود)
  decision?: string;        // قرار المحكمة بعد الانعقاد
  nextSessionDate?: string; // YYYY-MM-DD عند الترحيل
  status: SessionStatus;
  assignedLawyer?: string;
  rollOrder?: number;       // رقم الرول بالجلسة
  createdAt: number;
}

export interface StatutoryDeadline {
  id: string;
  caseId?: string;
  title: string;
  ruleId: DeadlineRuleId;
  triggerDate: string;   // تاريخ الحكم / الإعلان / القرار (YYYY-MM-DD)
  baseDays: number;
  distanceDays: number;  // ميعاد مسافة
  dueDate: string;       // تاريخ انتهاء الميعاد الحتمي (YYYY-MM-DD)
  completed: boolean;
  notes?: string;
  createdAt: number;
}

export interface AgendaTask {
  id: string;
  caseId?: string;
  title: string;
  category: 'مذكرة' | 'إعلان' | 'رسوم وشهادات' | 'مراجعة موكل' | 'إداري';
  dueDate: string;       // YYYY-MM-DD
  priority: 'عاجل' | 'متوسط' | 'عادي';
  completed: boolean;
  assignedTo?: string;
  createdAt: number;
}

export interface FeeTransaction {
  id: string;
  caseId: string;
  type: 'دفعة أتعاب' | 'مصروفات قضائية';
  amount: number;
  date: string;          // YYYY-MM-DD
  description: string;
  createdAt: number;
}

export interface AgendaData {
  clients: LegalClient[];
  cases: JudicialCase[];
  sessions: CourtSession[];
  deadlines: StatutoryDeadline[];
  tasks: AgendaTask[];
  transactions: FeeTransaction[];
}
