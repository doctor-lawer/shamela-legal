import React, { useState, useMemo } from 'react';
import {
  Calculator,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
  Clock,
} from 'lucide-react';
import {
  DeadlineRuleId,
  JudicialCase,
  StatutoryDeadline,
} from '../../types/agenda';
import {
  DEADLINE_RULES,
  calculateStatutoryDeadline,
  formatArabicDate,
  getDeadlineUrgency,
  getTodayISO,
} from '../../utils/agendaUtils';

interface DeadlinesCalculatorTabProps {
  deadlines: StatutoryDeadline[];
  cases: JudicialCase[];
  onAddDeadline: (deadline: StatutoryDeadline) => void;
  onToggleDeadline: (id: string) => void;
  onDeleteDeadline: (id: string) => void;
}

export const DeadlinesCalculatorTab: React.FC<DeadlinesCalculatorTabProps> = ({
  deadlines,
  cases,
  onAddDeadline,
  onToggleDeadline,
  onDeleteDeadline,
}) => {
  const [selectedRuleId, setSelectedRuleId] = useState<DeadlineRuleId>('civil_appeal_40');
  const [triggerDate, setTriggerDate] = useState(getTodayISO());
  const [customDays, setCustomDays] = useState(40);
  const [distanceDays, setDistanceDays] = useState(0);
  const [extendOnFriday, setExtendOnFriday] = useState(true);
  const [linkedCaseId, setLinkedCaseId] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [filterMode, setFilterMode] = useState<'active' | 'all'>('active');

  const selectedRule = useMemo(
    () => DEADLINE_RULES.find(r => r.id === selectedRuleId) || DEADLINE_RULES[0],
    [selectedRuleId]
  );

  const effectiveBaseDays =
    selectedRuleId === 'custom' ? Math.max(1, Number(customDays) || 1) : selectedRule.defaultDays;

  const calculation = useMemo(
    () => calculateStatutoryDeadline(triggerDate, effectiveBaseDays, distanceDays, extendOnFriday),
    [triggerDate, effectiveBaseDays, distanceDays, extendOnFriday]
  );

  const handleRuleChange = (newRule: DeadlineRuleId) => {
    setSelectedRuleId(newRule);
    const meta = DEADLINE_RULES.find(r => r.id === newRule);
    if (meta) setCustomDays(meta.defaultDays);
  };

  const handleAddCalculated = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCase = cases.find(c => c.id === linkedCaseId);
    const autoTitle =
      title.trim() ||
      `${selectedRule.label}${targetCase ? ` — دعوى ${targetCase.caseNumber}/${targetCase.caseYear}` : ''}`;

    const newItem: StatutoryDeadline = {
      id: `dl-${Date.now()}`,
      caseId: linkedCaseId || undefined,
      title: autoTitle,
      ruleId: selectedRuleId,
      triggerDate,
      baseDays: effectiveBaseDays,
      distanceDays: Number(distanceDays) || 0,
      dueDate: calculation.dueDate,
      completed: false,
      notes: notes.trim() || undefined,
      createdAt: Date.now(),
    };
    onAddDeadline(newItem);
    setTitle('');
    setNotes('');
  };

  const sortedDeadlines = useMemo(() => {
    return [...deadlines]
      .filter(d => (filterMode === 'active' ? !d.completed : true))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [deadlines, filterMode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Right Column (RTL first): Statutory Appeal Calculator */}
      <div className="lg:col-span-5 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-4 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#242634] pb-2.5">
          <Calculator className="w-5 h-5 text-[#ffd700]" />
          <div>
            <h3 className="font-bold text-[#f5ecd0] text-sm">حاسبة المواعيد الحتمية والطعون</h3>
            <p className="text-[11px] text-gray-400">
              احتساب دقيق لمواعيد الاستئناف والنقض والقضاء الإداري وميعاد المسافة
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCalculated} className="space-y-3 text-xs text-gray-200">
          <div>
            <label htmlFor="calc-rule-select" className="block text-gray-300 font-semibold mb-1">
              نوع الطعن أو الميعاد الإجرائي
            </label>
            <select
              id="calc-rule-select"
              value={selectedRuleId}
              onChange={e => handleRuleChange(e.target.value as DeadlineRuleId)}
              className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
            >
              {DEADLINE_RULES.map(rule => (
                <option key={rule.id} value={rule.id}>
                  {rule.label} ({rule.defaultDays} يوم)
                </option>
              ))}
            </select>
            <p className="text-[10px] text-gray-400 mt-1">{selectedRule.legalBasis}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label htmlFor="calc-trigger-date" className="block text-gray-300 font-semibold mb-1">
                تاريخ الحكم / الإعلان
              </label>
              <input
                id="calc-trigger-date"
                type="date"
                value={triggerDate}
                onChange={e => setTriggerDate(e.target.value)}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="calc-base-days" className="block text-gray-300 font-semibold mb-1">
                الأيام الأصلية
              </label>
              <input
                id="calc-base-days"
                type="number"
                min="1"
                disabled={selectedRuleId !== 'custom'}
                value={effectiveBaseDays}
                onChange={e => setCustomDays(Number(e.target.value))}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-2 text-gray-100 tabular-nums disabled:opacity-60 focus:border-[#d4af37] outline-none"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="calc-distance-days" className="block text-gray-300 font-semibold mb-1">
                ميعاد مسافة (أيام)
              </label>
              <input
                id="calc-distance-days"
                type="number"
                min="0"
                max="60"
                value={distanceDays}
                onChange={e => setDistanceDays(Math.max(0, Number(e.target.value) || 0))}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={extendOnFriday}
              onChange={e => setExtendOnFriday(e.target.checked)}
              className="accent-[#d4af37]"
            />
            <span>مد الميعاد تلقائياً لأول يوم عمل تالٍ إذا صادف آخره يوم عطلة الجمعة</span>
          </label>

          {/* Result Preview Box */}
          <div className="bg-[#18150d] border border-[#d4af37]/60 rounded-lg p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#e6c875] font-semibold">آخر يوم قانوني لتقديم الطعن:</span>
              <span className="text-[11px] text-gray-400 tabular-nums">
                الإجمالي: {calculation.totalDays} يوم
              </span>
            </div>
            <div className="text-base font-bold text-[#ffd700] tabular-nums">
              {formatArabicDate(calculation.dueDate)} ({calculation.dueDate})
            </div>
            {calculation.extendedFromWeekend && (
              <p className="text-[10px] text-amber-300">
                * صادف نهاية الميعاد يوم {calculation.originalDayName} فامتد تلقائياً إلى {calculation.finalDayName}.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="calc-linked-case" className="block text-gray-300 font-semibold mb-1">
                ربط بدعوى (اختياري)
              </label>
              <select
                id="calc-linked-case"
                value={linkedCaseId}
                onChange={e => setLinkedCaseId(e.target.value)}
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              >
                <option value="">— ميعاد عام غير مرتبط —</option>
                {cases.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.caseNumber}/{c.caseYear} — {c.clientName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="calc-title-input" className="block text-gray-300 font-semibold mb-1">
                عنوان التذكير
              </label>
              <input
                id="calc-title-input"
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="يُولّد تلقائياً إذا تُرك فارغاً"
                className="w-full bg-[#191a24] border border-[#313344] rounded-lg px-2.5 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#d4af37] to-[#b0870f] hover:from-[#e4bf45] hover:to-[#c29715] text-[#0b0c10] font-bold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>حساب وإضافة لجدول المواعيد الحتمية</span>
          </button>
        </form>
      </div>

      {/* Left Column: Active Statutory Deadlines Monitor */}
      <div className="lg:col-span-7 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-4 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242634] pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-[#f5ecd0] text-sm">سجل التنبيهات والمواعيد الحتمية</h3>
              <p className="text-[11px] text-gray-400">
                مراقبة آجال الطعن والتظلمات مرتبة حسب الأقرب للانقضاء
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#181922] p-1 rounded-lg border border-[#2a2c3a]">
            <button
              type="button"
              onClick={() => setFilterMode('active')}
              className={`px-3 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                filterMode === 'active'
                  ? 'bg-[#d4af37] text-[#0b0c10]'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              النشطة فقط
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                filterMode === 'all'
                  ? 'bg-[#d4af37] text-[#0b0c10]'
                  : 'text-gray-300 hover:text-white'
              }`}
            >
              الكل ({deadlines.length})
            </button>
          </div>
        </div>

        {sortedDeadlines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-10 text-center text-gray-400 text-xs">
            <CheckCircle2 className="w-8 h-8 text-emerald-500/70 mb-2" />
            <p className="font-semibold text-gray-200">لا توجد مواعيد طعن معلقة حالياً</p>
            <p className="text-[11px] mt-1">استخدم الحاسبة الجانبية لاحتساب وإدراج أي ميعاد استئناف أو نقض.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#232533]">
            {sortedDeadlines.map(dl => {
              const urgency = getDeadlineUrgency(dl);
              const linkedCase = cases.find(c => c.id === dl.caseId);
              const urgencyColor =
                urgency.level === 'overdue'
                  ? 'text-red-400'
                  : urgency.level === 'today'
                  ? 'text-amber-300'
                  : urgency.level === 'urgent'
                  ? 'text-amber-400'
                  : urgency.level === 'completed'
                  ? 'text-emerald-400'
                  : 'text-sky-300';

              return (
                <div
                  key={dl.id}
                  className="py-3 flex items-start justify-between gap-3 hover:bg-[#171822]/70 px-2 rounded transition"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      aria-label={`تعليم الميعاد "${dl.title}" كمُنجز`}
                      checked={dl.completed}
                      onChange={() => onToggleDeadline(dl.id)}
                      className="mt-1 accent-[#d4af37] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 space-y-1">
                      <p
                        className={`text-xs font-bold ${
                          dl.completed ? 'line-through text-gray-500' : 'text-gray-100'
                        }`}
                      >
                        {dl.title}
                      </p>
                      <div className="text-[11px] text-gray-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        <span>تاريخ البدء: {dl.triggerDate}</span>
                        <span>·</span>
                        <span>
                          المدة: {dl.baseDays} يوم{dl.distanceDays > 0 ? ` + ${dl.distanceDays} مسافة` : ''}
                        </span>
                        {linkedCase && (
                          <>
                            <span>·</span>
                            <span className="text-gray-300">
                              دعوى {linkedCase.caseNumber}/{linkedCase.caseYear}
                            </span>
                          </>
                        )}
                      </div>
                      {dl.notes && <p className="text-[11px] text-gray-400">{dl.notes}</p>}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-left tabular-nums">
                      <div className="text-xs font-bold text-gray-100">{dl.dueDate}</div>
                      <div className={`text-[11px] font-bold flex items-center justify-end gap-1 ${urgencyColor}`}>
                        {(urgency.level === 'overdue' || urgency.level === 'today') && (
                          <AlertTriangle className="w-3 h-3" />
                        )}
                        <span>{urgency.label}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDeadline(dl.id)}
                      aria-label={`حذف الميعاد ${dl.title}`}
                      className="p-1.5 text-gray-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
