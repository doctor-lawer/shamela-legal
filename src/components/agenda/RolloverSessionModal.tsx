import React, { useState, useEffect } from 'react';
import { X, ArrowLeftRight, CalendarClock } from 'lucide-react';
import { CaseStatus, CourtSession, JudicialCase } from '../../types/agenda';
import {
  COMMON_COURT_DECISIONS,
  RolloverParams,
  addDaysToISO,
  formatArabicDate,
} from '../../utils/agendaUtils';

interface RolloverSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: CourtSession | null;
  parentCase: JudicialCase | null;
  onConfirmRollover: (params: RolloverParams) => void;
}

const NEXT_STATUS_OPTIONS: CaseStatus[] = [
  'متداولة',
  'محجوزة للحكم',
  'موقوفة',
  'محكوم فيها',
  'منتهية',
];

export const RolloverSessionModal: React.FC<RolloverSessionModalProps> = ({
  isOpen,
  onClose,
  session,
  parentCase,
  onConfirmRollover,
}) => {
  const [decision, setDecision] = useState('');
  const [nextSessionDate, setNextSessionDate] = useState('');
  const [nextRequiredAction, setNextRequiredAction] = useState('');
  const [nextCaseStatus, setNextCaseStatus] = useState<CaseStatus>('متداولة');
  const [createFollowUpTask, setCreateFollowUpTask] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !session) return;
    setErrorMsg('');
    setDecision('');
    setNextSessionDate(addDaysToISO(session.sessionDate, 14));
    setNextRequiredAction('');
    setNextCaseStatus('متداولة');
    setCreateFollowUpTask(true);
  }, [isOpen, session]);

  if (!isOpen || !session) return null;

  const isFinalStatus = nextCaseStatus === 'محكوم فيها' || nextCaseStatus === 'منتهية';

  const handleSelectPreset = (preset: string) => {
    setDecision(preset);
    if (preset.includes('حجز الدعوى للحكم')) {
      setNextCaseStatus('محجوزة للحكم');
      setNextRequiredAction('النطق بالحكم وإيداع المذكرة الختامية');
    } else if (preset.includes('صدور حكم فاصل')) {
      setNextCaseStatus('محكوم فيها');
      setNextSessionDate('');
      setCreateFollowUpTask(false);
    } else {
      setNextCaseStatus('متداولة');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision.trim()) {
      setErrorMsg('يرجى إدخال قرار المحكمة في الجلسة.');
      return;
    }
    if (!isFinalStatus && !nextSessionDate) {
      setErrorMsg('يرجى تحديد تاريخ الجلسة القادمة عند ترحيل الدعوى.');
      return;
    }

    onConfirmRollover({
      sessionId: session.id,
      decision: decision.trim(),
      nextSessionDate: isFinalStatus ? undefined : nextSessionDate,
      nextRequiredAction: nextRequiredAction.trim(),
      nextCaseStatus,
      reservedForJudgment: nextCaseStatus === 'محجوزة للحكم',
      createFollowUpTask: !isFinalStatus && createFollowUpTask,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rollover-modal-title"
    >
      <div className="w-full max-w-xl bg-[#111218] border border-[#d4af37]/70 rounded-xl shadow-[0_0_25px_rgba(212,175,55,0.25)] overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-[#ffd700]" />
            <div>
              <h3 id="rollover-modal-title" className="font-bold text-[#f5ecd0] text-sm sm:text-base">
                ترحيل وتأجيل الجلسة وإثبات القرار
              </h3>
              {parentCase && (
                <p className="text-[11px] text-gray-400">
                  دعوى <span className="tabular-nums text-gray-200">{parentCase.caseNumber}/{parentCase.caseYear}</span> · {parentCase.clientName} · جلسة {formatArabicDate(session.sessionDate)}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الترحيل"
            className="text-gray-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs text-gray-200">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-500/50 text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Quick preset decisions */}
          <div>
            <span className="block text-gray-400 mb-1.5 font-semibold">اختيار سريع لقرارات المحكمة الشائعة:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {COMMON_COURT_DECISIONS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-right px-2.5 py-1.5 rounded-md border text-[11px] transition ${
                    decision === preset
                      ? 'bg-[#2a2310] border-[#d4af37] text-[#ffd700] font-semibold'
                      : 'bg-[#161720] border-[#292b38] text-gray-300 hover:border-[#d4af37]/50'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="rollover-decision-input" className="block text-gray-300 font-semibold mb-1">
              نص قرار المحكمة *
            </label>
            <input
              id="rollover-decision-input"
              type="text"
              value={decision}
              onChange={e => setDecision(e.target.value)}
              placeholder="اكتب قرار الدائرة كما أثبت بمحضر الجلسة..."
              className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rollover-case-status" className="block text-gray-300 font-semibold mb-1">
                تحديث حالة الدعوى بعد الجلسة
              </label>
              <select
                id="rollover-case-status"
                value={nextCaseStatus}
                onChange={e => setNextCaseStatus(e.target.value as CaseStatus)}
                className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
              >
                {NEXT_STATUS_OPTIONS.map(st => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {!isFinalStatus && (
              <div>
                <label htmlFor="rollover-next-date" className="block text-gray-300 font-semibold mb-1">
                  تاريخ الجلسة المؤجل إليها *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="rollover-next-date"
                    type="date"
                    value={nextSessionDate}
                    onChange={e => setNextSessionDate(e.target.value)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  {[7, 14, 21, 30].map(days => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setNextSessionDate(addDaysToISO(session.sessionDate, days))}
                      className="px-2 py-0.5 rounded bg-[#1a1c26] hover:bg-[#252836] border border-[#2f3242] text-[10px] text-gray-300 tabular-nums whitespace-nowrap"
                    >
                      +{days} يوم
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isFinalStatus && (
            <>
              <div>
                <label htmlFor="rollover-next-action" className="block text-gray-300 font-semibold mb-1">
                  المطلوب تجهيزه للجلسة القادمة
                </label>
                <input
                  id="rollover-next-action"
                  type="text"
                  value={nextRequiredAction}
                  onChange={e => setNextRequiredAction(e.target.value)}
                  placeholder="مثال: إيداع أصل المذكرة والاطلاع على تقرير الخبير"
                  className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                />
              </div>

              <label className="flex items-center gap-2 bg-[#161720] border border-[#2a2c38] p-2.5 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={createFollowUpTask}
                  onChange={e => setCreateFollowUpTask(e.target.checked)}
                  className="accent-[#d4af37]"
                />
                <CalendarClock className="w-4 h-4 text-[#d4af37] shrink-0" />
                <span>إنشاء مهمة إدارية تلقائية قبل الجلسة القادمة بيومين</span>
              </label>
            </>
          )}

          <div className="pt-3 border-t border-[#262835] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#1d1f2a] hover:bg-[#272a38] text-gray-300 font-semibold whitespace-nowrap shrink-0"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#d4af37] to-[#b0870f] hover:from-[#e4bf45] hover:to-[#c29715] text-[#0b0c10] font-bold whitespace-nowrap shrink-0"
            >
              تأكيد ترحيل الجلسة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
