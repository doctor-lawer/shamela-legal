import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Gavel,
  Scale,
  Clock,
  Users,
  Wallet,
  Printer,
  Plus,
  Search,
  ArrowLeftRight,
  ChevronRight,
  ChevronLeft,
  FolderOpen,
  Download,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Smartphone,
} from 'lucide-react';
import {
  AgendaData,
  AgendaTask,
  CaseStatus,
  CourtDegree,
  CourtSession,
  FeeTransaction,
  JudicialCase,
  LegalClient,
  StatutoryDeadline,
} from '../types/agenda';
import { LegalBook } from '../types/library';
import {
  RolloverParams,
  addDaysToISO,
  applySessionRollover,
  buildArabicMonthGrid,
  computeAgendaFinancialTotals,
  computeCaseFinancials,
  formatArabicDate,
  formatArabicMonthYear,
  formatCurrency,
  getDeadlineUrgency,
  getTodayISO,
} from '../utils/agendaUtils';
import { CaseSessionModal } from './agenda/CaseSessionModal';
import { RolloverSessionModal } from './agenda/RolloverSessionModal';
import { CaseDetailDrawer } from './agenda/CaseDetailDrawer';
import { DeadlinesCalculatorTab } from './agenda/DeadlinesCalculatorTab';
import { ClientsTab } from './agenda/ClientsTab';
import { TasksFeesTab } from './agenda/TasksFeesTab';

export type AgendaSubTab = 'roll' | 'cases' | 'deadlines' | 'clients' | 'tasks_fees';
type RollQuickRange = 'today' | 'tomorrow' | 'week' | 'selected' | 'all_upcoming';

interface JudicialAgendaPanelProps {
  agenda: AgendaData;
  books: LegalBook[];
  onUpdateAgenda: (nextAgenda: AgendaData) => void;
  onOpenLibraryBook: (bookId: string) => void;
  activeTab?: AgendaSubTab;
  onTabChange?: (tab: AgendaSubTab) => void;
  isStandaloneMode?: boolean;
}

const WEEKDAY_HEADERS = [
  'السبت',
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
];

export const JudicialAgendaPanel: React.FC<JudicialAgendaPanelProps> = ({
  agenda,
  books,
  onUpdateAgenda,
  onOpenLibraryBook,
  activeTab: controlledTab,
  onTabChange,
  isStandaloneMode = false,
}) => {
  const todayISO = getTodayISO();
  const tomorrowISO = addDaysToISO(todayISO, 1);
  const weekEndISO = addDaysToISO(todayISO, 7);

  const [internalTab, setInternalTab] = useState<AgendaSubTab>('roll');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: AgendaSubTab) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [rollRange, setRollRange] = useState<RollQuickRange>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);

  // Calendar Month State
  const initialDateParts = todayISO.split('-').map(Number);
  const [calYear, setCalYear] = useState<number>(initialDateParts[0]);
  const [calMonth0, setCalMonth0] = useState<number>(initialDateParts[1] - 1);

  // Search & Filters
  const [rollSearch, setRollSearch] = useState('');
  const [caseSearch, setCaseSearch] = useState('');
  const [caseStatusFilter, setCaseStatusFilter] = useState<CaseStatus | 'الكل'>('الكل');
  const [caseDegreeFilter, setCaseDegreeFilter] = useState<CourtDegree | 'الكل'>('الكل');

  // Modals & Drawers
  const [isCaseModalOpen, setIsCaseModalOpen] = useState(false);
  const [caseModalMode, setCaseModalMode] = useState<'new_case' | 'add_session'>('new_case');
  const [editingCase, setEditingCase] = useState<JudicialCase | null>(null);
  const [preselectedCaseId, setPreselectedCaseId] = useState<string | undefined>(undefined);

  const [rolloverTargetSession, setRolloverTargetSession] = useState<CourtSession | null>(null);
  const [detailCaseId, setDetailCaseId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // KPI computations
  const todaySessionsCount = useMemo(
    () =>
      agenda.sessions.filter(
        s => s.sessionDate === todayISO && s.status !== 'مشطوبة'
      ).length,
    [agenda.sessions, todayISO]
  );

  const urgentDeadlinesCount = useMemo(
    () =>
      agenda.deadlines.filter(d => {
        if (d.completed) return false;
        const u = getDeadlineUrgency(d, todayISO);
        return u.level === 'overdue' || u.level === 'today' || u.level === 'urgent';
      }).length,
    [agenda.deadlines, todayISO]
  );

  const activeCasesCount = useMemo(
    () =>
      agenda.cases.filter(
        c => c.status !== 'منتهية' && c.status !== 'محكوم فيها'
      ).length,
    [agenda.cases]
  );

  const financialTotals = useMemo(
    () => computeAgendaFinancialTotals(agenda.cases, agenda.transactions),
    [agenda.cases, agenda.transactions]
  );

  const calendarCells = useMemo(
    () => buildArabicMonthGrid(calYear, calMonth0, agenda.sessions, agenda.deadlines),
    [calYear, calMonth0, agenda.sessions, agenda.deadlines]
  );

  const caseMap = useMemo(
    () => new Map(agenda.cases.map(c => [c.id, c])),
    [agenda.cases]
  );

  // Filtered Court Roll Sessions
  const filteredRollSessions = useMemo(() => {
    const q = rollSearch.trim().toLowerCase();
    return agenda.sessions
      .filter(s => {
        if (s.status === 'مشطوبة') return false;
        if (rollRange === 'today') return s.sessionDate === todayISO;
        if (rollRange === 'tomorrow') return s.sessionDate === tomorrowISO;
        if (rollRange === 'week')
          return s.sessionDate >= todayISO && s.sessionDate <= weekEndISO;
        if (rollRange === 'selected') return s.sessionDate === selectedDate;
        return s.sessionDate >= todayISO;
      })
      .filter(s => {
        if (!q) return true;
        const c = caseMap.get(s.caseId);
        return (
          s.courtName.toLowerCase().includes(q) ||
          s.circuit.toLowerCase().includes(q) ||
          s.requiredAction.toLowerCase().includes(q) ||
          (c?.caseNumber.toLowerCase().includes(q) ?? false) ||
          (c?.clientName.toLowerCase().includes(q) ?? false) ||
          (c?.opponentName.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const dCmp = a.sessionDate.localeCompare(b.sessionDate);
        if (dCmp !== 0) return dCmp;
        return (a.sessionTime || '09:00').localeCompare(b.sessionTime || '09:00');
      });
  }, [
    agenda.sessions,
    rollRange,
    todayISO,
    tomorrowISO,
    weekEndISO,
    selectedDate,
    rollSearch,
    caseMap,
  ]);

  // Filtered Cases Registry
  const filteredCases = useMemo(() => {
    const q = caseSearch.trim().toLowerCase();
    return agenda.cases
      .filter(c => (caseStatusFilter === 'الكل' ? true : c.status === caseStatusFilter))
      .filter(c => (caseDegreeFilter === 'الكل' ? true : c.courtDegree === caseDegreeFilter))
      .filter(c => {
        if (!q) return true;
        return (
          c.caseNumber.toLowerCase().includes(q) ||
          c.caseYear.includes(q) ||
          c.courtName.toLowerCase().includes(q) ||
          c.clientName.toLowerCase().includes(q) ||
          c.opponentName.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [agenda.cases, caseSearch, caseStatusFilter, caseDegreeFilter]);

  // Handlers
  const handlePrevMonth = () => {
    if (calMonth0 === 0) {
      setCalYear(y => y - 1);
      setCalMonth0(11);
    } else {
      setCalMonth0(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth0 === 11) {
      setCalYear(y => y + 1);
      setCalMonth0(0);
    } else {
      setCalMonth0(m => m + 1);
    }
  };

  const handleSaveNewCaseWithSession = (
    savedCase: JudicialCase,
    firstSession?: CourtSession
  ) => {
    const exists = agenda.cases.some(c => c.id === savedCase.id);
    const updatedCases = exists
      ? agenda.cases.map(c => (c.id === savedCase.id ? savedCase : c))
      : [savedCase, ...agenda.cases];
    const updatedSessions = firstSession
      ? [firstSession, ...agenda.sessions]
      : agenda.sessions;

    onUpdateAgenda({
      ...agenda,
      cases: updatedCases,
      sessions: updatedSessions,
    });
  };

  const handleSaveAdditionalSession = (newSess: CourtSession) => {
    onUpdateAgenda({
      ...agenda,
      sessions: [newSess, ...agenda.sessions],
    });
  };

  const handleConfirmRollover = (params: RolloverParams) => {
    const nextAgenda = applySessionRollover(agenda, params);
    onUpdateAgenda(nextAgenda);
  };

  const handleDeleteCase = (caseId: string) => {
    onUpdateAgenda({
      ...agenda,
      cases: agenda.cases.filter(c => c.id !== caseId),
      sessions: agenda.sessions.filter(s => s.caseId !== caseId),
      deadlines: agenda.deadlines.filter(d => d.caseId !== caseId),
      tasks: agenda.tasks.filter(t => t.caseId !== caseId),
      transactions: agenda.transactions.filter(t => t.caseId !== caseId),
    });
  };

  const handleLinkBookToCase = (caseId: string, bookId: string) => {
    onUpdateAgenda({
      ...agenda,
      cases: agenda.cases.map(c => {
        if (c.id !== caseId) return c;
        const current = c.linkedBookIds || [];
        if (current.includes(bookId)) return c;
        return { ...c, linkedBookIds: [...current, bookId], updatedAt: Date.now() };
      }),
    });
  };

  const handleUnlinkBookFromCase = (caseId: string, bookId: string) => {
    onUpdateAgenda({
      ...agenda,
      cases: agenda.cases.map(c => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          linkedBookIds: (c.linkedBookIds || []).filter(id => id !== bookId),
          updatedAt: Date.now(),
        };
      }),
    });
  };

  // Deadlines handlers
  const handleAddDeadline = (dl: StatutoryDeadline) => {
    onUpdateAgenda({ ...agenda, deadlines: [dl, ...agenda.deadlines] });
  };
  const handleToggleDeadline = (id: string) => {
    onUpdateAgenda({
      ...agenda,
      deadlines: agenda.deadlines.map(d =>
        d.id === id ? { ...d, completed: !d.completed } : d
      ),
    });
  };
  const handleDeleteDeadline = (id: string) => {
    onUpdateAgenda({
      ...agenda,
      deadlines: agenda.deadlines.filter(d => d.id !== id),
    });
  };

  // Clients handlers
  const handleSaveClient = (client: LegalClient) => {
    const exists = agenda.clients.some(c => c.id === client.id);
    const updated = exists
      ? agenda.clients.map(c => (c.id === client.id ? client : c))
      : [client, ...agenda.clients];
    onUpdateAgenda({ ...agenda, clients: updated });
  };
  const handleDeleteClient = (clientId: string) => {
    onUpdateAgenda({
      ...agenda,
      clients: agenda.clients.filter(c => c.id !== clientId),
    });
  };

  // Tasks & Fees handlers
  const handleAddTask = (task: AgendaTask) => {
    onUpdateAgenda({ ...agenda, tasks: [task, ...agenda.tasks] });
  };
  const handleToggleTask = (taskId: string) => {
    onUpdateAgenda({
      ...agenda,
      tasks: agenda.tasks.map(t =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    });
  };
  const handleDeleteTask = (taskId: string) => {
    onUpdateAgenda({
      ...agenda,
      tasks: agenda.tasks.filter(t => t.id !== taskId),
    });
  };
  const handleAddTransaction = (tx: FeeTransaction) => {
    onUpdateAgenda({ ...agenda, transactions: [tx, ...agenda.transactions] });
  };
  const handleDeleteTransaction = (txId: string) => {
    onUpdateAgenda({
      ...agenda,
      transactions: agenda.transactions.filter(t => t.id !== txId),
    });
  };

  // Export Agenda JSON directly
  const handleExportAgendaJSON = () => {
    const json = JSON.stringify(
      {
        app: 'الأجندة القضائية - المكتبة القانونية الشاملة',
        exportedAt: new Date().toISOString(),
        agenda,
      },
      null,
      2
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `الأجندة-القضائية-${todayISO}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintCourtRoll = () => {
    window.print();
  };

  const handleClearSampleData = () => {
    onUpdateAgenda({
      clients: [],
      cases: [],
      sessions: [],
      deadlines: [],
      tasks: [],
      transactions: [],
    });
    setConfirmClearAll(false);
  };

  const detailCase = detailCaseId ? caseMap.get(detailCaseId) || null : null;
  const detailClient = detailCase
    ? agenda.clients.find(
        cl => cl.id === detailCase.clientId || cl.name === detailCase.clientName
      )
    : undefined;

  const rolloverParentCase = rolloverTargetSession
    ? caseMap.get(rolloverTargetSession.caseId) || null
    : null;

  const rollRangeLabel =
    rollRange === 'today'
      ? `رول جلسات اليوم (${formatArabicDate(todayISO)})`
      : rollRange === 'tomorrow'
      ? `رول جلسات الغد (${formatArabicDate(tomorrowISO)})`
      : rollRange === 'week'
      ? 'رول جلسات الأسبوع القادم (7 أيام)'
      : rollRange === 'selected'
      ? `رول جلسات يوم ${formatArabicDate(selectedDate)}`
      : 'كافة الجلسات القادمة المسجلة';

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0e0f14] overflow-hidden">
      {/* Top Action Header */}
      <div className="bg-[#15161e] border-b border-[#2a2c38] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 no-print">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[#252010] border border-[#d4af37]/50 text-[#ffd700]">
            <Gavel className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#f5ecd0]">
              الأجندة القضائية وإدارة مكتب المحاماة
            </h2>
            <p className="text-[11px] text-gray-400">
              رول الجلسات، ترحيل القرارات، حاسبة المواعيد الحتمية، التوكيلات، والأتعاب — محفوظة محلياً أوفلاين
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isStandaloneMode && (
            <a
              href="./downloads/الأجندة_القضائية_للأندرويد.html"
              download="الأجندة_القضائية_للأندرويد.html"
              className="px-3 py-1.5 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/50 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="تحميل نسخة الأجندة المنفصلة للهواتف والأندرويد للعمل أوفلاين بدون المكتبة"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>نسخة الأندرويد المستقلة</span>
            </a>
          )}

          <button
            type="button"
            onClick={handlePrintCourtRoll}
            className="px-3 py-1.5 rounded-lg bg-[#1d1f2a] hover:bg-[#282b3a] border border-[#323548] text-gray-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5 text-[#d4af37]" />
            <span>طباعة الرول</span>
          </button>

          <button
            type="button"
            onClick={handleExportAgendaJSON}
            className="px-3 py-1.5 rounded-lg bg-[#1d1f2a] hover:bg-[#282b3a] border border-[#323548] text-gray-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">تصدير الأجندة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingCase(null);
              setPreselectedCaseId(undefined);
              setCaseModalMode('new_case');
              setIsCaseModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#d4af37] to-[#b0870f] hover:from-[#e4bf45] hover:to-[#c29715] text-[#0b0c10] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>قيد دعوى / جلسة</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Workspace */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
        {/* Top KPI Summary Strip (Tabular Figures, Single Elevation) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 no-print">
          <button
            type="button"
            onClick={() => {
              setActiveTab('roll');
              setRollRange('today');
            }}
            className="text-right bg-[#13141c] hover:border-[#d4af37]/60 border border-[#2a2c3a] rounded-lg px-3.5 py-2.5 transition flex items-center justify-between"
          >
            <div>
              <span className="text-[11px] text-gray-400 block">جلسات اليوم</span>
              <span className="text-xl font-bold text-[#ffd700] tabular-nums">
                {todaySessionsCount}
              </span>
            </div>
            <Calendar className="w-5 h-5 text-[#d4af37]/80 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('deadlines')}
            className="text-right bg-[#13141c] hover:border-amber-500/60 border border-[#2a2c3a] rounded-lg px-3.5 py-2.5 transition flex items-center justify-between"
          >
            <div>
              <span className="text-[11px] text-gray-400 block">مواعيد طعن عاجلة</span>
              <span
                className={`text-xl font-bold tabular-nums ${
                  urgentDeadlinesCount > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {urgentDeadlinesCount}
              </span>
            </div>
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${
                urgentDeadlinesCount > 0 ? 'text-amber-400' : 'text-emerald-500/70'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cases')}
            className="text-right bg-[#13141c] hover:border-[#d4af37]/60 border border-[#2a2c3a] rounded-lg px-3.5 py-2.5 transition flex items-center justify-between"
          >
            <div>
              <span className="text-[11px] text-gray-400 block">القضايا المتداولة</span>
              <span className="text-xl font-bold text-gray-100 tabular-nums">
                {activeCasesCount}
              </span>
            </div>
            <Scale className="w-5 h-5 text-sky-400/80 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks_fees')}
            className="text-right bg-[#13141c] hover:border-emerald-500/60 border border-[#2a2c3a] rounded-lg px-3.5 py-2.5 transition flex items-center justify-between"
          >
            <div>
              <span className="text-[11px] text-gray-400 block">الأتعاب المستحقة للتحصيل</span>
              <span className="text-xl font-bold text-emerald-400 tabular-nums">
                {formatCurrency(financialTotals.remainingFees)}
              </span>
            </div>
            <Wallet className="w-5 h-5 text-emerald-400/80 shrink-0" />
          </button>
        </div>

        {/* Sub-Navigation Tabs (Hidden on mobile when standalone bottom nav handles navigation) */}
        <div
          className={`flex-wrap items-center justify-between gap-2 border-b border-[#262835] pb-2 no-print ${
            isStandaloneMode ? 'hidden md:flex' : 'flex'
          }`}
        >
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="أقسام الأجندة القضائية">
            {[
              { id: 'roll', label: 'رول الجلسات والتقويم', icon: Calendar },
              { id: 'cases', label: `سجل القضايا (${agenda.cases.length})`, icon: Scale },
              { id: 'deadlines', label: `المواعيد والطعون (${urgentDeadlinesCount})`, icon: Clock },
              { id: 'clients', label: `الموكلون والتوكيلات (${agenda.clients.length})`, icon: Users },
              { id: 'tasks_fees', label: 'المهام والأتعاب', icon: Wallet },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as AgendaSubTab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#2a2310] border border-[#d4af37] text-[#ffd700]'
                      : 'bg-[#15161f] border border-[#272936] text-gray-300 hover:text-white hover:border-[#3a3d50]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Clean Slate Reset */}
          {agenda.cases.length > 0 && (
            <div className="text-[11px]">
              {!confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="text-gray-500 hover:text-red-400 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>بدء مكتب فارغ</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="text-red-300">مسح جميع القضايا والجلسات؟</span>
                  <button
                    type="button"
                    onClick={handleClearSampleData}
                    className="px-2 py-0.5 rounded bg-red-600 text-white font-bold"
                  >
                    تأكيد
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-0.5 rounded bg-[#222431] text-gray-300"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* TAB 1: Court Roll & Interactive Monthly Calendar */}
        {activeTab === 'roll' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Interactive Arabic Monthly Calendar */}
            <div className="xl:col-span-4 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-3.5 space-y-3 no-print self-start">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="الشهر السابق"
                  className="p-1.5 rounded-lg bg-[#1a1b26] hover:bg-[#242636] text-gray-300 border border-[#2d3042]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="font-bold text-sm text-[#ffd700]">
                  {formatArabicMonthYear(calYear, calMonth0)}
                </div>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="الشهر التالي"
                  className="p-1.5 rounded-lg bg-[#1a1b26] hover:bg-[#242636] text-gray-300 border border-[#2d3042]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-gray-400">
                {WEEKDAY_HEADERS.map(day => (
                  <div key={day} className="py-1">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map(cell => {
                  const isToday = cell.isoDate === todayISO;
                  const isSelected =
                    rollRange === 'selected' && cell.isoDate === selectedDate;
                  return (
                    <button
                      key={cell.isoDate}
                      type="button"
                      onClick={() => {
                        setSelectedDate(cell.isoDate);
                        setRollRange('selected');
                      }}
                      aria-label={`${cell.isoDate} (${cell.sessionsCount} جلسات)`}
                      className={`h-11 rounded-lg border text-xs flex flex-col items-center justify-center transition relative ${
                        isSelected
                          ? 'bg-[#2e260e] border-[#ffd700] text-[#ffd700] font-bold'
                          : isToday
                          ? 'bg-[#1a1d2a] border-[#d4af37]/70 text-white font-bold'
                          : cell.inCurrentMonth
                          ? 'bg-[#161721] border-[#242634] text-gray-200 hover:border-[#3c4056]'
                          : 'bg-[#101118] border-transparent text-gray-600'
                      }`}
                    >
                      <span className="tabular-nums">{cell.dayNumber}</span>
                      {(cell.sessionsCount > 0 || cell.deadlinesCount > 0) && (
                        <div className="flex items-center gap-1 mt-0.5 text-[9px] tabular-nums leading-none">
                          {cell.sessionsCount > 0 && (
                            <span className="text-[#ffd700] font-bold">
                              {cell.sessionsCount}ج
                            </span>
                          )}
                          {cell.deadlinesCount > 0 && (
                            <span className="text-red-400 font-bold">
                              {cell.deadlinesCount}م
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#232533] flex items-center justify-between text-[10px] text-gray-400">
                <span>اختصار: ج = جلسة · م = ميعاد طعن</span>
                <button
                  type="button"
                  onClick={() => {
                    const parts = todayISO.split('-').map(Number);
                    setCalYear(parts[0]);
                    setCalMonth0(parts[1] - 1);
                    setSelectedDate(todayISO);
                    setRollRange('today');
                  }}
                  className="text-[#d4af37] hover:underline font-semibold"
                >
                  العودة لليوم
                </button>
              </div>
            </div>

            {/* Court Roll Area (Also Printable Area) */}
            <div
              id="printable-court-roll"
              className="xl:col-span-8 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-4 flex flex-col space-y-3"
            >
              {/* Print-only Header */}
              <div className="hidden print:block border-b-2 border-black pb-3 mb-3 text-black">
                <h1 className="text-xl font-bold">رول الجلسات القضائي — المكتبة القانونية الشاملة</h1>
                <p className="text-sm mt-1">{rollRangeLabel}</p>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                <div className="flex flex-wrap items-center gap-1 bg-[#181923] p-1 rounded-lg border border-[#292b3a]">
                  {[
                    { id: 'today', label: 'جلسات اليوم' },
                    { id: 'tomorrow', label: 'جلسات الغد' },
                    { id: 'week', label: 'هذا الأسبوع' },
                    { id: 'all_upcoming', label: 'كل القادمة' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRollRange(opt.id as RollQuickRange)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                        rollRange === opt.id
                          ? 'bg-[#d4af37] text-[#0b0c10]'
                          : 'text-gray-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  {rollRange === 'selected' && (
                    <span className="px-2.5 py-1 rounded text-xs font-bold bg-[#2e260e] text-[#ffd700] tabular-nums">
                      {selectedDate}
                    </span>
                  )}
                </div>

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    aria-label="بحث في رول الجلسات"
                    value={rollSearch}
                    onChange={e => setRollSearch(e.target.value)}
                    placeholder="فلترة برقم الدعوى، المحكمة، الموكل..."
                    className="w-full bg-[#181923] border border-[#2d3042] rounded-lg pr-8 pl-3 py-1.5 text-xs text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-300 border-b border-[#232533] pb-2 no-print">
                <span className="font-bold text-[#f5ecd0]">{rollRangeLabel}</span>
                <span className="tabular-nums text-gray-400">
                  العدد: <strong className="text-[#ffd700]">{filteredRollSessions.length}</strong> جلسة
                </span>
              </div>

              {/* Roll Table */}
              {filteredRollSessions.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-xs space-y-2 no-print">
                  <CheckCircle2 className="w-8 h-8 text-[#d4af37]/60 mx-auto" />
                  <p className="font-semibold text-gray-200">
                    لا توجد جلسات مجدولة ضمن هذا النطاق
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCase(null);
                      setCaseModalMode('new_case');
                      setIsCaseModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#222431] hover:bg-[#2d3042] border border-[#3a3d52] text-[#ffd700] font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>قيد دعوى أو جلسة الآن</span>
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead className="bg-[#181923] border-b border-[#2a2c3a] text-gray-400 print:bg-gray-100 print:text-black">
                      <tr>
                        <th className="py-2.5 px-2.5 font-semibold">التاريخ والوقت</th>
                        <th className="py-2.5 px-2.5 font-semibold">الدعوى والأطراف</th>
                        <th className="py-2.5 px-2.5 font-semibold">المحكمة والدائرة</th>
                        <th className="py-2.5 px-2.5 font-semibold">المطلوب / القرار</th>
                        <th className="py-2.5 px-2.5 font-semibold text-left no-print">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222430] print:divide-gray-300">
                      {filteredRollSessions.map(sess => {
                        const c = caseMap.get(sess.caseId);
                        const canRollover =
                          sess.status === 'قادمة' || sess.status === 'محجوزة للحكم';
                        return (
                          <tr
                            key={sess.id}
                            className="hover:bg-[#171823] transition print:text-black"
                          >
                            <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                              <div className="font-bold text-[#ffd700] tabular-nums print:text-black">
                                {sess.sessionDate}
                              </div>
                              <div className="text-[11px] text-gray-400 tabular-nums print:text-gray-700">
                                {sess.sessionTime || '09:30'}
                                {sess.rollOrder ? ` · رول ${sess.rollOrder}` : ''}
                              </div>
                              <div className="text-[10px] text-amber-300 mt-0.5 print:text-black">
                                {sess.status}
                              </div>
                            </td>

                            <td className="py-2.5 px-2.5 align-top">
                              {c ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setDetailCaseId(c.id)}
                                    className="font-bold text-gray-100 hover:text-[#ffd700] text-right transition print:text-black"
                                  >
                                    دعوى <span className="tabular-nums">{c.caseNumber}/{c.caseYear}</span> ({c.courtDegree})
                                  </button>
                                  <div className="text-[11px] text-gray-300 mt-0.5 print:text-black">
                                    {c.clientName} ({c.clientRole}) <span className="text-gray-500">ضد</span> {c.opponentName}
                                  </div>
                                  <div className="text-[10px] text-gray-400 truncate max-w-[230px] print:text-gray-700">
                                    {c.subject}
                                  </div>
                                </>
                              ) : (
                                <span className="text-gray-400">ملف غير مرتبط</span>
                              )}
                            </td>

                            <td className="py-2.5 px-2.5 align-top">
                              <div className="font-semibold text-gray-200 print:text-black">
                                {sess.courtName}
                              </div>
                              <div className="text-[11px] text-gray-400 print:text-gray-700">
                                {sess.circuit} {sess.hall ? `· ${sess.hall}` : ''}
                              </div>
                              {sess.assignedLawyer && (
                                <div className="text-[10px] text-gray-400 mt-0.5">
                                  الحاضر: {sess.assignedLawyer}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-2.5 align-top max-w-[240px]">
                              <div className="text-gray-100 print:text-black">
                                {sess.requiredAction}
                              </div>
                              {sess.decision && (
                                <div className="text-[11px] text-emerald-400 mt-1 print:text-black">
                                  القرار: {sess.decision}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-2.5 align-top text-left no-print">
                              <div className="inline-flex items-center gap-1.5">
                                {canRollover && (
                                  <button
                                    type="button"
                                    onClick={() => setRolloverTargetSession(sess)}
                                    className="px-2.5 py-1 rounded bg-[#272210] hover:bg-[#3a3114] border border-[#d4af37]/60 text-[#ffd700] text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <ArrowLeftRight className="w-3 h-3" />
                                    <span>ترحيل الجلسة</span>
                                  </button>
                                )}
                                {c && (
                                  <button
                                    type="button"
                                    onClick={() => setDetailCaseId(c.id)}
                                    aria-label={`فتح ملف الدعوى ${c.caseNumber}/${c.caseYear}`}
                                    className="p-1.5 rounded bg-[#1d1f2b] hover:bg-[#2a2d3e] text-gray-300"
                                  >
                                    <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Cases Registry */}
        {activeTab === 'cases' && (
          <div className="space-y-3">
            <div className="bg-[#13141c] border border-[#2a2c3a] rounded-xl p-3 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="بحث في سجل القضايا"
                  value={caseSearch}
                  onChange={e => setCaseSearch(e.target.value)}
                  placeholder="بحث برقم الدعوى، السنة، اسم الموكل، الخصم، أو الموضوع..."
                  className="w-full bg-[#191a24] border border-[#313344] rounded-lg pr-9 pl-3 py-1.5 text-xs text-gray-100 focus:border-[#d4af37] outline-none"
                />
              </div>

              <select
                aria-label="فلترة حسب درجة المحكمة"
                value={caseDegreeFilter}
                onChange={e => setCaseDegreeFilter(e.target.value as any)}
                className="bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-1.5 text-xs text-gray-200 outline-none focus:border-[#d4af37]"
              >
                <option value="الكل">كل المحاكم</option>
                <option value="جزئي">جزئي</option>
                <option value="ابتدائي">ابتدائي</option>
                <option value="استئناف">استئناف</option>
                <option value="نقض">نقض</option>
                <option value="مجلس الدولة / إداري">مجلس الدولة / إداري</option>
                <option value="اقتصادي">اقتصادي</option>
                <option value="أسرة">أسرة</option>
                <option value="عمالي">عمالي</option>
                <option value="جنح / جنايات">جنح / جنايات</option>
              </select>

              <select
                aria-label="فلترة حسب حالة الدعوى"
                value={caseStatusFilter}
                onChange={e => setCaseStatusFilter(e.target.value as any)}
                className="bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-1.5 text-xs text-gray-200 outline-none focus:border-[#d4af37]"
              >
                <option value="الكل">كل الحالات</option>
                <option value="متداولة">متداولة</option>
                <option value="محجوزة للحكم">محجوزة للحكم</option>
                <option value="موقوفة">موقوفة</option>
                <option value="طعن">طعن</option>
                <option value="محكوم فيها">محكوم فيها</option>
                <option value="منتهية">منتهية</option>
              </select>
            </div>

            {filteredCases.length === 0 ? (
              <div className="bg-[#13141c] border border-[#2a2c3a] rounded-xl p-10 text-center text-gray-400 text-xs">
                <Scale className="w-8 h-8 text-[#d4af37]/60 mx-auto mb-2" />
                <p className="font-semibold text-gray-200">لا توجد قضايا مطابقة للبحث</p>
              </div>
            ) : (
              <div className="bg-[#13141c] border border-[#2a2c3a] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#181923] border-b border-[#2a2c3a] text-gray-400">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">رقم الدعوى</th>
                        <th className="py-2.5 px-3 font-semibold">المحكمة والموضوع</th>
                        <th className="py-2.5 px-3 font-semibold">الموكل والخصم</th>
                        <th className="py-2.5 px-3 font-semibold">الجلسة القادمة</th>
                        <th className="py-2.5 px-3 font-semibold">الحالة والمتبقي</th>
                        <th className="py-2.5 px-3 font-semibold text-left">إدارة الملف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222430] text-gray-200">
                      {filteredCases.map(c => {
                        const upcomingSess = agenda.sessions
                          .filter(
                            s =>
                              s.caseId === c.id &&
                              (s.status === 'قادمة' || s.status === 'محجوزة للحكم')
                          )
                          .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))[0];
                        const fin = computeCaseFinancials(c, agenda.transactions);
                        const linkedBooksCount = c.linkedBookIds?.length || 0;

                        return (
                          <tr key={c.id} className="hover:bg-[#181924] transition">
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              <div className="font-bold text-[#ffd700] tabular-nums">
                                {c.caseNumber} / {c.caseYear}
                              </div>
                              <div className="text-[11px] text-gray-400">{c.courtDegree}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-semibold text-gray-100">{c.courtName}</div>
                              <div className="text-[11px] text-gray-400">{c.circuit}</div>
                              <div className="text-[11px] text-gray-300 mt-0.5">{c.subject}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-semibold text-gray-100">
                                {c.clientName}{' '}
                                <span className="text-[10px] text-gray-400 font-normal">
                                  ({c.clientRole})
                                </span>
                              </div>
                              <div className="text-[11px] text-gray-400">ضد: {c.opponentName}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-nowrap tabular-nums">
                              {upcomingSess ? (
                                <div>
                                  <span className="font-bold text-gray-100">
                                    {upcomingSess.sessionDate}
                                  </span>
                                  <span className="block text-[10px] text-gray-400 truncate max-w-[140px]">
                                    {upcomingSess.requiredAction}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-gray-500">لا توجد جلسة قادمة</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              <div className="font-semibold text-amber-300">{c.status}</div>
                              <div className="text-[11px] text-gray-400 tabular-nums mt-0.5">
                                متبقي: {formatCurrency(fin.remainingFees)}
                                {linkedBooksCount > 0 ? ` · ${linkedBooksCount} مرجع` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 align-top text-left">
                              <button
                                type="button"
                                onClick={() => setDetailCaseId(c.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#222431] hover:bg-[#2d3042] border border-[#383b50] text-[#f5ecd0] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <FolderOpen className="w-3.5 h-3.5 text-[#d4af37]" />
                                <span>فتح الملف</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Statutory Deadlines & Appeal Calculator */}
        {activeTab === 'deadlines' && (
          <DeadlinesCalculatorTab
            deadlines={agenda.deadlines}
            cases={agenda.cases}
            onAddDeadline={handleAddDeadline}
            onToggleDeadline={handleToggleDeadline}
            onDeleteDeadline={handleDeleteDeadline}
          />
        )}

        {/* TAB 4: Clients & Powers of Attorney */}
        {activeTab === 'clients' && (
          <ClientsTab
            clients={agenda.clients}
            cases={agenda.cases}
            onSaveClient={handleSaveClient}
            onDeleteClient={handleDeleteClient}
          />
        )}

        {/* TAB 5: Office Tasks & Fees Ledger */}
        {activeTab === 'tasks_fees' && (
          <TasksFeesTab
            tasks={agenda.tasks}
            transactions={agenda.transactions}
            cases={agenda.cases}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onAddTransaction={handleAddTransaction}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}
      </div>

      {/* Modals & Drawers */}
      <CaseSessionModal
        isOpen={isCaseModalOpen}
        onClose={() => setIsCaseModalOpen(false)}
        clients={agenda.clients}
        existingCases={agenda.cases}
        initialMode={caseModalMode}
        editingCase={editingCase}
        preselectedCaseId={preselectedCaseId}
        preselectedDate={rollRange === 'selected' ? selectedDate : todayISO}
        onSaveNewCaseWithSession={handleSaveNewCaseWithSession}
        onSaveAdditionalSession={handleSaveAdditionalSession}
      />

      <RolloverSessionModal
        isOpen={!!rolloverTargetSession}
        onClose={() => setRolloverTargetSession(null)}
        session={rolloverTargetSession}
        parentCase={rolloverParentCase}
        onConfirmRollover={handleConfirmRollover}
      />

      <CaseDetailDrawer
        caseItem={detailCase}
        client={detailClient}
        sessions={agenda.sessions}
        deadlines={agenda.deadlines}
        transactions={agenda.transactions}
        books={books}
        onClose={() => setDetailCaseId(null)}
        onEditCase={c => {
          setDetailCaseId(null);
          setEditingCase(c);
          setCaseModalMode('new_case');
          setIsCaseModalOpen(true);
        }}
        onDeleteCase={handleDeleteCase}
        onScheduleSessionForCase={caseId => {
          setEditingCase(null);
          setPreselectedCaseId(caseId);
          setCaseModalMode('add_session');
          setIsCaseModalOpen(true);
        }}
        onOpenRolloverModal={sess => setRolloverTargetSession(sess)}
        onLinkBookToCase={handleLinkBookToCase}
        onUnlinkBookFromCase={handleUnlinkBookFromCase}
        onOpenLibraryBook={bookId => {
          setDetailCaseId(null);
          onOpenLibraryBook(bookId);
        }}
      />
    </div>
  );
};
