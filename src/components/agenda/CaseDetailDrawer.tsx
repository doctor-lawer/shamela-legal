import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Calendar,
  FileText,
  Scale,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  Wallet,
} from 'lucide-react';
import {
  CourtSession,
  FeeTransaction,
  JudicialCase,
  LegalClient,
  StatutoryDeadline,
} from '../../types/agenda';
import { LegalBook } from '../../types/library';
import {
  computeCaseFinancials,
  formatArabicDate,
  formatCurrency,
} from '../../utils/agendaUtils';

interface CaseDetailDrawerProps {
  caseItem: JudicialCase | null;
  client?: LegalClient;
  sessions: CourtSession[];
  deadlines: StatutoryDeadline[];
  transactions: FeeTransaction[];
  books: LegalBook[];
  onClose: () => void;
  onEditCase: (c: JudicialCase) => void;
  onDeleteCase: (caseId: string) => void;
  onScheduleSessionForCase: (caseId: string) => void;
  onOpenRolloverModal: (session: CourtSession) => void;
  onLinkBookToCase: (caseId: string, bookId: string) => void;
  onUnlinkBookFromCase: (caseId: string, bookId: string) => void;
  onOpenLibraryBook: (bookId: string) => void;
}

export const CaseDetailDrawer: React.FC<CaseDetailDrawerProps> = ({
  caseItem,
  client,
  sessions,
  deadlines,
  transactions,
  books,
  onClose,
  onEditCase,
  onDeleteCase,
  onScheduleSessionForCase,
  onOpenRolloverModal,
  onLinkBookToCase,
  onUnlinkBookFromCase,
  onOpenLibraryBook,
}) => {
  const [selectedBookToAdd, setSelectedBookToAdd] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!caseItem) return null;

  const caseSessions = [...sessions]
    .filter(s => s.caseId === caseItem.id)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

  const caseDeadlines = deadlines.filter(d => d.caseId === caseItem.id);
  const financials = computeCaseFinancials(caseItem, transactions);
  const linkedBookIds = caseItem.linkedBookIds || [];
  const linkedBooks = books.filter(b => linkedBookIds.includes(b.id));
  const availableBooks = books.filter(b => !linkedBookIds.includes(b.id));

  const handleAttachBook = () => {
    const targetId = selectedBookToAdd || availableBooks[0]?.id;
    if (!targetId) return;
    onLinkBookToCase(caseItem.id, targetId);
    setSelectedBookToAdd('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-detail-title"
    >
      <div className="w-full max-w-2xl bg-[#101117] border-r border-[#d4af37]/50 h-full flex flex-col shadow-2xl">
        {/* Top Bar */}
        <div className="bg-[#171822] border-b border-[#2b2d3d] px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Scale className="w-5 h-5 text-[#ffd700] shrink-0" />
            <div className="min-w-0">
              <h3 id="case-detail-title" className="font-bold text-[#f5ecd0] text-sm sm:text-base truncate">
                ملف الدعوى رقم <span className="tabular-nums">{caseItem.caseNumber}/{caseItem.caseYear}</span> ({caseItem.courtDegree})
              </h3>
              <p className="text-[11px] text-gray-400 truncate">
                {caseItem.courtName} · {caseItem.circuit} {caseItem.hall ? `· ${caseItem.hall}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEditCase(caseItem)}
              className="px-2.5 py-1.5 rounded-md bg-[#222431] hover:bg-[#2d3042] text-gray-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>تعديل</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق ملف الدعوى"
              className="p-1.5 text-gray-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-gray-200">
          {/* Case Subject & Parties Grid */}
          <div className="bg-[#151620] border border-[#2a2c3a] rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242634] pb-2">
              <span className="font-bold text-[#ffd700] text-sm">{caseItem.subject}</span>
              <span className="text-xs font-semibold text-amber-300">{caseItem.status}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div>
                <span className="text-gray-400 block">الموكل وصفته:</span>
                <span className="text-gray-100 font-semibold">
                  {caseItem.clientName} ({caseItem.clientRole})
                </span>
                {client?.poaNumber && (
                  <span className="text-gray-400 block mt-0.5 tabular-nums">
                    توكيل رقم: {client.poaNumber} {client.poaOffice ? `· ${client.poaOffice}` : ''}
                  </span>
                )}
              </div>
              <div>
                <span className="text-gray-400 block">الخصم ومحاميه:</span>
                <span className="text-gray-100 font-semibold">{caseItem.opponentName}</span>
                {caseItem.opponentCounsel && (
                  <span className="text-gray-400 block mt-0.5">وكيل الخصم: {caseItem.opponentCounsel}</span>
                )}
              </div>
              {caseItem.assignedLawyer && (
                <div>
                  <span className="text-gray-400 block">المحامي المسؤول:</span>
                  <span className="text-gray-100">{caseItem.assignedLawyer}</span>
                </div>
              )}
              {caseItem.notes && (
                <div className="sm:col-span-2 bg-[#101118] border border-[#252736] p-2.5 rounded">
                  <span className="text-gray-400 block mb-0.5">ملاحظات الدفاع:</span>
                  <p className="text-gray-200 leading-relaxed">{caseItem.notes}</p>
                </div>
              )}
            </div>
          </div>

          {/* Per-case Financial Summary */}
          <div className="bg-[#151620] border border-[#2a2c3a] rounded-lg p-3.5">
            <div className="flex items-center gap-1.5 text-[#ffd700] font-bold mb-2.5">
              <Wallet className="w-4 h-4" />
              <span>بيان الأتعاب والمصروفات للدعوى</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="bg-[#101118] border border-[#242634] rounded p-2">
                <span className="text-[10px] text-gray-400 block">المتفق عليه</span>
                <span className="font-bold text-gray-100 tabular-nums">{formatCurrency(financials.agreedFees)}</span>
              </div>
              <div className="bg-[#101118] border border-[#242634] rounded p-2">
                <span className="text-[10px] text-gray-400 block">المقبوض</span>
                <span className="font-bold text-emerald-400 tabular-nums">{formatCurrency(financials.paidFees)}</span>
              </div>
              <div className="bg-[#101118] border border-[#242634] rounded p-2">
                <span className="text-[10px] text-gray-400 block">المتبقي</span>
                <span className="font-bold text-amber-300 tabular-nums">{formatCurrency(financials.remainingFees)}</span>
              </div>
              <div className="bg-[#101118] border border-[#242634] rounded p-2">
                <span className="text-[10px] text-gray-400 block">مصروفات قضائية</span>
                <span className="font-bold text-sky-300 tabular-nums">{formatCurrency(financials.expenses)}</span>
              </div>
            </div>
          </div>

          {/* Linked Library Books (Shamela Integration) */}
          <div className="bg-[#151620] border border-[#2a2c3a] rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#ffd700] font-bold">
                <BookOpen className="w-4 h-4" />
                <span>المراجع القانونية المرتبطة من المكتبة الشاملة ({linkedBooks.length})</span>
              </div>
            </div>

            {linkedBooks.length === 0 ? (
              <p className="text-gray-400 text-[11px]">
                لم يتم ربط أي مرجع أو شرح فقهي بهذه الدعوى بعد. اربط مرجعاً للرجوع إليه فوراً أثناء التحضير.
              </p>
            ) : (
              <div className="space-y-1.5">
                {linkedBooks.map(book => (
                  <div
                    key={book.id}
                    className="flex items-center justify-between gap-2 bg-[#101118] border border-[#262838] rounded px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-gray-100 block truncate">{book.title}</span>
                      <span className="text-[10px] text-gray-400">{book.author}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenLibraryBook(book.id)}
                        className="px-2.5 py-1 rounded bg-[#272210] hover:bg-[#3a3114] border border-[#d4af37]/50 text-[#ffd700] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>فتح المرجع</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnlinkBookFromCase(caseItem.id, book.id)}
                        aria-label={`فك ربط ${book.title}`}
                        className="p-1 text-gray-500 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {availableBooks.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <select
                  aria-label="اختيار مرجع قانوني لربطه بالقضية"
                  value={selectedBookToAdd || availableBooks[0]?.id || ''}
                  onChange={e => setSelectedBookToAdd(e.target.value)}
                  className="flex-1 bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-200 outline-none focus:border-[#d4af37]"
                >
                  {availableBooks.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title} — {b.author}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAttachBook}
                  className="px-3 py-1.5 rounded bg-[#222431] hover:bg-[#2d3042] border border-[#3b3e52] text-gray-200 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[#d4af37]" />
                  <span>ربط بالملف</span>
                </button>
              </div>
            )}
          </div>

          {/* Chronological Hearing History ("تداول الجلسات") */}
          <div className="bg-[#151620] border border-[#2a2c3a] rounded-lg p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#ffd700] font-bold">
                <Calendar className="w-4 h-4" />
                <span>سجل تداول الجلسات ({caseSessions.length})</span>
              </div>
              <button
                type="button"
                onClick={() => onScheduleSessionForCase(caseItem.id)}
                className="px-2.5 py-1 rounded bg-[#d4af37] hover:bg-[#e5bf45] text-[#0b0c10] font-bold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة جلسة</span>
              </button>
            </div>

            {caseSessions.length === 0 ? (
              <p className="text-gray-400 text-[11px]">لا توجد جلسات مسجلة لهذه الدعوى.</p>
            ) : (
              <div className="divide-y divide-[#252735]">
                {caseSessions.map(sess => (
                  <div key={sess.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-100 tabular-nums">
                          {formatArabicDate(sess.sessionDate)}
                        </span>
                        <span className="text-[11px] text-gray-400 tabular-nums">
                          {sess.sessionTime || '09:30'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            sess.status === 'قادمة' || sess.status === 'محجوزة للحكم'
                              ? 'text-[#ffd700]'
                              : 'text-gray-400'
                          }`}
                        >
                          {sess.status}
                        </span>
                        {(sess.status === 'قادمة' || sess.status === 'محجوزة للحكم') && (
                          <button
                            type="button"
                            onClick={() => onOpenRolloverModal(sess)}
                            className="px-2 py-0.5 rounded bg-[#222431] hover:bg-[#2d3042] border border-[#3a3d52] text-[10px] text-amber-300 font-semibold whitespace-nowrap"
                          >
                            ترحيل / قرار
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] text-gray-300">
                      <span className="text-gray-400">المطلوب: </span>
                      {sess.requiredAction}
                    </p>
                    {sess.decision && (
                      <p className="text-[11px] text-emerald-300">
                        <span className="text-gray-400">قرار المحكمة: </span>
                        {sess.decision}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Case Deadlines */}
          {caseDeadlines.length > 0 && (
            <div className="bg-[#151620] border border-[#2a2c3a] rounded-lg p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-[#ffd700] font-bold">
                <FileText className="w-4 h-4" />
                <span>المواعيد القانونية المرتبطة ({caseDeadlines.length})</span>
              </div>
              {caseDeadlines.map(dl => (
                <div key={dl.id} className="flex items-center justify-between bg-[#101118] border border-[#242634] px-3 py-2 rounded">
                  <span className={dl.completed ? 'line-through text-gray-500' : 'text-gray-200'}>
                    {dl.title}
                  </span>
                  <span className="tabular-nums text-amber-300 font-semibold">{dl.dueDate}</span>
                </div>
              ))}
            </div>
          )}

          {/* Delete Case Action (inline confirmation) */}
          <div className="pt-2 border-t border-[#242634] flex items-center justify-between">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-red-400 hover:text-red-300 text-[11px] flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف ملف الدعوى نهائياً</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-red-300 text-[11px]">تأكيد حذف الدعوى وجميع جلساتها؟</span>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteCase(caseItem.id);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-white font-bold text-[11px]"
                >
                  نعم، احذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1 rounded bg-[#222431] text-gray-300 text-[11px]"
                >
                  تراجع
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
