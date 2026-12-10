import React, { useState, useEffect } from 'react';
import { X, Gavel, Calendar } from 'lucide-react';
import {
  CaseStatus,
  CourtDegree,
  CourtSession,
  JudicialCase,
  LegalClient,
} from '../../types/agenda';
import { getTodayISO } from '../../utils/agendaUtils';

const COURT_DEGREES: CourtDegree[] = [
  'جزئي',
  'ابتدائي',
  'استئناف',
  'نقض',
  'مجلس الدولة / إداري',
  'اقتصادي',
  'أسرة',
  'عمالي',
  'جنح / جنايات',
];

const CASE_STATUSES: CaseStatus[] = [
  'متداولة',
  'محجوزة للحكم',
  'موقوفة',
  'طعن',
  'محكوم فيها',
  'منتهية',
];

interface CaseSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: LegalClient[];
  existingCases: JudicialCase[];
  initialMode?: 'new_case' | 'add_session';
  editingCase?: JudicialCase | null;
  preselectedCaseId?: string;
  preselectedDate?: string;
  onSaveNewCaseWithSession: (
    newCase: JudicialCase,
    firstSession?: CourtSession
  ) => void;
  onSaveAdditionalSession: (session: CourtSession) => void;
}

export const CaseSessionModal: React.FC<CaseSessionModalProps> = ({
  isOpen,
  onClose,
  clients,
  existingCases,
  initialMode = 'new_case',
  editingCase,
  preselectedCaseId,
  preselectedDate,
  onSaveNewCaseWithSession,
  onSaveAdditionalSession,
}) => {
  const [mode, setMode] = useState<'new_case' | 'add_session'>(initialMode);
  const [errorMsg, setErrorMsg] = useState('');

  // New / Edit Case fields
  const [caseNumber, setCaseNumber] = useState('');
  const [caseYear, setCaseYear] = useState(String(new Date().getFullYear()));
  const [courtDegree, setCourtDegree] = useState<CourtDegree>('ابتدائي');
  const [courtName, setCourtName] = useState('');
  const [circuit, setCircuit] = useState('');
  const [hall, setHall] = useState('');
  const [subject, setSubject] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientRole, setClientRole] = useState('مدعي');
  const [opponentName, setOpponentName] = useState('');
  const [opponentCounsel, setOpponentCounsel] = useState('');
  const [assignedLawyer, setAssignedLawyer] = useState('');
  const [status, setStatus] = useState<CaseStatus>('متداولة');
  const [agreedFees, setAgreedFees] = useState('');
  const [caseNotes, setCaseNotes] = useState('');

  // Session fields
  const [includeFirstSession, setIncludeFirstSession] = useState(true);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [sessionDate, setSessionDate] = useState(preselectedDate || getTodayISO());
  const [sessionTime, setSessionTime] = useState('09:30');
  const [requiredAction, setRequiredAction] = useState('');
  const [rollOrder, setRollOrder] = useState('');
  const [sessionLawyer, setSessionLawyer] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingCase) {
      setMode('new_case');
      setCaseNumber(editingCase.caseNumber);
      setCaseYear(editingCase.caseYear);
      setCourtDegree(editingCase.courtDegree);
      setCourtName(editingCase.courtName);
      setCircuit(editingCase.circuit);
      setHall(editingCase.hall || '');
      setSubject(editingCase.subject);
      setClientId(editingCase.clientId || '');
      setClientName(editingCase.clientName);
      setClientRole(editingCase.clientRole);
      setOpponentName(editingCase.opponentName);
      setOpponentCounsel(editingCase.opponentCounsel || '');
      setAssignedLawyer(editingCase.assignedLawyer || '');
      setStatus(editingCase.status);
      setAgreedFees(editingCase.agreedFees ? String(editingCase.agreedFees) : '');
      setCaseNotes(editingCase.notes || '');
      setIncludeFirstSession(false);
    } else {
      setMode(initialMode);
      setCaseNumber('');
      setCaseYear(String(new Date().getFullYear()));
      setCourtDegree('ابتدائي');
      setCourtName('');
      setCircuit('');
      setHall('');
      setSubject('');
      setClientId('');
      setClientName('');
      setClientRole('مدعي');
      setOpponentName('');
      setOpponentCounsel('');
      setAssignedLawyer('');
      setStatus('متداولة');
      setAgreedFees('');
      setCaseNotes('');
      setIncludeFirstSession(true);
      setSelectedCaseId(preselectedCaseId || existingCases[0]?.id || '');
      setSessionDate(preselectedDate || getTodayISO());
      setSessionTime('09:30');
      setRequiredAction('');
      setRollOrder('');
      setSessionLawyer('');
    }
  }, [isOpen, editingCase, initialMode, preselectedCaseId, preselectedDate, existingCases]);

  if (!isOpen) return null;

  const handleClientSelect = (selectedId: string) => {
    setClientId(selectedId);
    const found = clients.find(c => c.id === selectedId);
    if (found) {
      setClientName(found.name);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'add_session') {
      const targetCase = existingCases.find(c => c.id === selectedCaseId);
      if (!targetCase) {
        setErrorMsg('يرجى اختيار الدعوى المراد قيد الجلسة لها.');
        return;
      }
      if (!sessionDate) {
        setErrorMsg('يرجى تحديد تاريخ الجلسة.');
        return;
      }
      const newSess: CourtSession = {
        id: `sess-${Date.now()}`,
        caseId: targetCase.id,
        sessionDate,
        sessionTime: sessionTime || '09:30',
        courtName: targetCase.courtName,
        circuit: targetCase.circuit,
        hall: targetCase.hall,
        requiredAction: requiredAction.trim() || 'متابعة التداول وتقديم الطلبات',
        status: 'قادمة',
        assignedLawyer: sessionLawyer.trim() || targetCase.assignedLawyer,
        rollOrder: rollOrder ? Number(rollOrder) : undefined,
        createdAt: Date.now(),
      };
      onSaveAdditionalSession(newSess);
      onClose();
      return;
    }

    if (!caseNumber.trim() || !courtName.trim() || !clientName.trim()) {
      setErrorMsg('رقم الدعوى واسم المحكمة واسم الموكل حقول مطلوبة.');
      return;
    }

    const now = Date.now();
    const caseId = editingCase ? editingCase.id : `case-${now}`;
    const savedCase: JudicialCase = {
      id: caseId,
      caseNumber: caseNumber.trim(),
      caseYear: caseYear.trim() || String(new Date().getFullYear()),
      courtDegree,
      courtName: courtName.trim(),
      circuit: circuit.trim() || 'الدائرة المختصة',
      hall: hall.trim() || undefined,
      subject: subject.trim() || 'دعوى قضائية',
      clientId: clientId || undefined,
      clientName: clientName.trim(),
      clientRole: clientRole.trim() || 'مدعي',
      opponentName: opponentName.trim() || 'غير محدد',
      opponentCounsel: opponentCounsel.trim() || undefined,
      assignedLawyer: assignedLawyer.trim() || undefined,
      status,
      agreedFees: Number(agreedFees) || 0,
      linkedBookIds: editingCase?.linkedBookIds || [],
      notes: caseNotes.trim() || undefined,
      createdAt: editingCase ? editingCase.createdAt : now,
      updatedAt: now,
    };

    let firstSession: CourtSession | undefined;
    if (!editingCase && includeFirstSession && sessionDate) {
      firstSession = {
        id: `sess-${now + 1}`,
        caseId,
        sessionDate,
        sessionTime: sessionTime || '09:30',
        courtName: savedCase.courtName,
        circuit: savedCase.circuit,
        hall: savedCase.hall,
        requiredAction: requiredAction.trim() || 'حضور أول جلسة وتقديم المستندات',
        status: status === 'محجوزة للحكم' ? 'محجوزة للحكم' : 'قادمة',
        assignedLawyer: savedCase.assignedLawyer,
        rollOrder: rollOrder ? Number(rollOrder) : undefined,
        createdAt: now,
      };
    }

    onSaveNewCaseWithSession(savedCase, firstSession);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-session-modal-title"
    >
      <div className="w-full max-w-2xl bg-[#111218] border border-[#d4af37]/60 rounded-xl shadow-[0_0_25px_rgba(212,175,55,0.2)] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gavel className="w-5 h-5 text-[#d4af37]" />
            <h3 id="case-session-modal-title" className="font-bold text-[#f5ecd0] text-sm sm:text-base">
              {editingCase ? `تعديل ملف الدعوى ${editingCase.caseNumber}/${editingCase.caseYear}` : 'قيد دعوى أو جلسة قضائية'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة القيد"
            className="text-gray-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher if creating */}
        {!editingCase && existingCases.length > 0 && (
          <div className="bg-[#14151c] border-b border-[#262835] px-5 py-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('new_case')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                mode === 'new_case'
                  ? 'bg-[#d4af37] text-[#0b0c10]'
                  : 'bg-[#1c1e28] text-gray-300 hover:text-white border border-[#2d3040]'
              }`}
            >
              قيد دعوى جديدة + جلسة
            </button>
            <button
              type="button"
              onClick={() => setMode('add_session')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                mode === 'add_session'
                  ? 'bg-[#d4af37] text-[#0b0c10]'
                  : 'bg-[#1c1e28] text-gray-300 hover:text-white border border-[#2d3040]'
              }`}
            >
              إضافة جلسة لدعوى قائمة
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs text-gray-200 flex-1">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-500/50 text-red-200">
              {errorMsg}
            </div>
          )}

          {mode === 'add_session' ? (
            <div className="space-y-3">
              <div>
                <label htmlFor="select-existing-case" className="block text-gray-300 font-semibold mb-1">
                  اختر الدعوى المسجلة *
                </label>
                <select
                  id="select-existing-case"
                  value={selectedCaseId}
                  onChange={e => setSelectedCaseId(e.target.value)}
                  className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                >
                  {existingCases.map(c => (
                    <option key={c.id} value={c.id}>
                      دعوى {c.caseNumber}/{c.caseYear} — {c.clientName} ضد {c.opponentName} ({c.courtName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="add-sess-date" className="block text-gray-300 font-semibold mb-1">
                    تاريخ الجلسة *
                  </label>
                  <input
                    id="add-sess-date"
                    type="date"
                    value={sessionDate}
                    onChange={e => setSessionDate(e.target.value)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="add-sess-time" className="block text-gray-300 font-semibold mb-1">
                    موعد الانعقاد
                  </label>
                  <input
                    id="add-sess-time"
                    type="time"
                    value={sessionTime}
                    onChange={e => setSessionTime(e.target.value)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="add-sess-roll" className="block text-gray-300 font-semibold mb-1">
                    رقم الرول (اختياري)
                  </label>
                  <input
                    id="add-sess-roll"
                    type="number"
                    min="1"
                    value={rollOrder}
                    onChange={e => setRollOrder(e.target.value)}
                    placeholder="مثال: 15"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="add-sess-action" className="block text-gray-300 font-semibold mb-1">
                    المطلوب بالجلسة
                  </label>
                  <input
                    id="add-sess-action"
                    type="text"
                    value={requiredAction}
                    onChange={e => setRequiredAction(e.target.value)}
                    placeholder="مثال: تقديم مذكرة الرد وحافظة المستندات"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="add-sess-lawyer" className="block text-gray-300 font-semibold mb-1">
                    المحامي الحاضر بالتكليف
                  </label>
                  <input
                    id="add-sess-lawyer"
                    type="text"
                    value={sessionLawyer}
                    onChange={e => setSessionLawyer(e.target.value)}
                    placeholder="اتركه فارغاً لاستخدام محامي الملف"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Row 1: Case Identity */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="case-num-input" className="block text-gray-300 font-semibold mb-1">
                    رقم الدعوى *
                  </label>
                  <input
                    id="case-num-input"
                    type="text"
                    value={caseNumber}
                    onChange={e => setCaseNumber(e.target.value)}
                    placeholder="مثال: 4821"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="case-year-input" className="block text-gray-300 font-semibold mb-1">
                    السنة القضائية *
                  </label>
                  <input
                    id="case-year-input"
                    type="text"
                    value={caseYear}
                    onChange={e => setCaseYear(e.target.value)}
                    placeholder="2025"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="case-degree-select" className="block text-gray-300 font-semibold mb-1">
                    درجة التقاضي
                  </label>
                  <select
                    id="case-degree-select"
                    value={courtDegree}
                    onChange={e => setCourtDegree(e.target.value as CourtDegree)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  >
                    {COURT_DEGREES.map(deg => (
                      <option key={deg} value={deg}>
                        {deg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="case-status-select" className="block text-gray-300 font-semibold mb-1">
                    حالة الدعوى
                  </label>
                  <select
                    id="case-status-select"
                    value={status}
                    onChange={e => setStatus(e.target.value as CaseStatus)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  >
                    {CASE_STATUSES.map(st => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Court & Circuit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="court-name-input" className="block text-gray-300 font-semibold mb-1">
                    اسم المحكمة *
                  </label>
                  <input
                    id="court-name-input"
                    type="text"
                    value={courtName}
                    onChange={e => setCourtName(e.target.value)}
                    placeholder="محكمة استئناف القاهرة"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="circuit-input" className="block text-gray-300 font-semibold mb-1">
                    الدائرة
                  </label>
                  <input
                    id="circuit-input"
                    type="text"
                    value={circuit}
                    onChange={e => setCircuit(e.target.value)}
                    placeholder="الدائرة 14 مدني"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="hall-input" className="block text-gray-300 font-semibold mb-1">
                    القاعة / الدور
                  </label>
                  <input
                    id="hall-input"
                    type="text"
                    value={hall}
                    onChange={e => setHall(e.target.value)}
                    placeholder="قاعة 4 - الدور الثاني"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Subject */}
              <div>
                <label htmlFor="case-subject-input" className="block text-gray-300 font-semibold mb-1">
                  موضوع الدعوى
                </label>
                <input
                  id="case-subject-input"
                  type="text"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="مثال: تعويض عن إخلال تعاقدي وفسخ عقد بيع"
                  className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                />
              </div>

              {/* Row 4: Parties */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="client-select-existing" className="block text-gray-300 font-semibold mb-1">
                    اختيار موكل مسجل (اختياري)
                  </label>
                  <select
                    id="client-select-existing"
                    value={clientId}
                    onChange={e => handleClientSelect(e.target.value)}
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  >
                    <option value="">— كتابة اسم الموكل يدوياً —</option>
                    {clients.map(cl => (
                      <option key={cl.id} value={cl.id}>
                        {cl.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="client-name-input" className="block text-gray-300 font-semibold mb-1">
                    اسم الموكل *
                  </label>
                  <input
                    id="client-name-input"
                    type="text"
                    value={clientName}
                    onChange={e => setClientName(e.target.value)}
                    placeholder="اسم الموكل أو الشركة"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="client-role-input" className="block text-gray-300 font-semibold mb-1">
                    صفة الموكل
                  </label>
                  <input
                    id="client-role-input"
                    type="text"
                    value={clientRole}
                    onChange={e => setClientRole(e.target.value)}
                    placeholder="مدعي / مستأنف / متهم"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="opponent-name-input" className="block text-gray-300 font-semibold mb-1">
                    اسم الخصم
                  </label>
                  <input
                    id="opponent-name-input"
                    type="text"
                    value={opponentName}
                    onChange={e => setOpponentName(e.target.value)}
                    placeholder="اسم الخصم"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="assigned-lawyer-input" className="block text-gray-300 font-semibold mb-1">
                    المحامي المسؤول
                  </label>
                  <input
                    id="assigned-lawyer-input"
                    type="text"
                    value={assignedLawyer}
                    onChange={e => setAssignedLawyer(e.target.value)}
                    placeholder="مثال: أ. محمود الشريف"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="agreed-fees-input" className="block text-gray-300 font-semibold mb-1">
                    الأتعاب المتفق عليها
                  </label>
                  <input
                    id="agreed-fees-input"
                    type="number"
                    min="0"
                    value={agreedFees}
                    onChange={e => setAgreedFees(e.target.value)}
                    placeholder="0"
                    className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                  />
                </div>
              </div>

              {/* Optional First Session Scheduling */}
              {!editingCase && (
                <div className="bg-[#15161f] border border-[#2a2c3a] rounded-lg p-3 space-y-3">
                  <label className="flex items-center gap-2 font-semibold text-[#ffd700] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeFirstSession}
                      onChange={e => setIncludeFirstSession(e.target.checked)}
                      className="accent-[#d4af37]"
                    />
                    <Calendar className="w-4 h-4" />
                    <span>جدولة الجلسة القادمة في رول المحكمة فوراً</span>
                  </label>

                  {includeFirstSession && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="first-sess-date" className="block text-gray-300 mb-1">
                          تاريخ الجلسة
                        </label>
                        <input
                          id="first-sess-date"
                          type="date"
                          value={sessionDate}
                          onChange={e => setSessionDate(e.target.value)}
                          className="w-full bg-[#101118] border border-[#313344] rounded-lg px-3 py-1.5 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="first-sess-time" className="block text-gray-300 mb-1">
                          الساعة
                        </label>
                        <input
                          id="first-sess-time"
                          type="time"
                          value={sessionTime}
                          onChange={e => setSessionTime(e.target.value)}
                          className="w-full bg-[#101118] border border-[#313344] rounded-lg px-3 py-1.5 text-gray-100 tabular-nums focus:border-[#d4af37] outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="first-sess-action" className="block text-gray-300 mb-1">
                          المطلوب بالجلسة
                        </label>
                        <input
                          id="first-sess-action"
                          type="text"
                          value={requiredAction}
                          onChange={e => setRequiredAction(e.target.value)}
                          placeholder="تقديم المستندات / الإعلان"
                          className="w-full bg-[#101118] border border-[#313344] rounded-lg px-3 py-1.5 text-gray-100 focus:border-[#d4af37] outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="case-notes-input" className="block text-gray-300 font-semibold mb-1">
                  ملاحظات استراتيجية والدفاع
                </label>
                <textarea
                  id="case-notes-input"
                  rows={2}
                  value={caseNotes}
                  onChange={e => setCaseNotes(e.target.value)}
                  placeholder="الدفوع المبدئية أو المستندات المطلوبة من الموكل..."
                  className="w-full bg-[#181922] border border-[#313344] rounded-lg px-3 py-2 text-gray-100 focus:border-[#d4af37] outline-none"
                />
              </div>
            </div>
          )}

          {/* Footer Buttons */}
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
              {editingCase ? 'حفظ التعديلات' : mode === 'add_session' ? 'إضافة الجلسة للرول' : 'حفظ الدعوى والجدولة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
