import React, { useState, useMemo } from 'react';
import { CheckSquare, Wallet, Plus, Trash2 } from 'lucide-react';
import {
  AgendaTask,
  FeeTransaction,
  JudicialCase,
} from '../../types/agenda';
import {
  computeAgendaFinancialTotals,
  formatCurrency,
  getTodayISO,
} from '../../utils/agendaUtils';

interface TasksFeesTabProps {
  tasks: AgendaTask[];
  transactions: FeeTransaction[];
  cases: JudicialCase[];
  onAddTask: (task: AgendaTask) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onAddTransaction: (tx: FeeTransaction) => void;
  onDeleteTransaction: (txId: string) => void;
}

export const TasksFeesTab: React.FC<TasksFeesTabProps> = ({
  tasks,
  transactions,
  cases,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  // Task Form State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCaseId, setTaskCaseId] = useState('');
  const [taskCategory, setTaskCategory] = useState<AgendaTask['category']>('مذكرة');
  const [taskDueDate, setTaskDueDate] = useState(getTodayISO());
  const [taskPriority, setTaskPriority] = useState<AgendaTask['priority']>('عاجل');

  // Fee Transaction Form State
  const [txCaseId, setTxCaseId] = useState(cases[0]?.id || '');
  const [txType, setTxType] = useState<FeeTransaction['type']>('دفعة أتعاب');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txDescription, setTxDescription] = useState('');

  const financialTotals = useMemo(
    () => computeAgendaFinancialTotals(cases, transactions),
    [cases, transactions]
  );

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask({
      id: `task-${Date.now()}`,
      caseId: taskCaseId || undefined,
      title: taskTitle.trim(),
      category: taskCategory,
      dueDate: taskDueDate,
      priority: taskPriority,
      completed: false,
      createdAt: Date.now(),
    });
    setTaskTitle('');
  };

  const handleAddTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(txAmount);
    const targetCaseId = txCaseId || cases[0]?.id;
    if (!targetCaseId || !numAmount || numAmount <= 0) return;

    onAddTransaction({
      id: `tx-${Date.now()}`,
      caseId: targetCaseId,
      type: txType,
      amount: numAmount,
      date: txDate,
      description: txDescription.trim() || txType,
      createdAt: Date.now(),
    });
    setTxAmount('');
    setTxDescription('');
  };

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.dueDate.localeCompare(b.dueDate);
      }),
    [tasks]
  );

  const sortedTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)),
    [transactions]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Administrative Tasks Checklist */}
      <div className="lg:col-span-6 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-4 flex flex-col space-y-4">
        <div className="flex items-center gap-2 border-b border-[#242634] pb-2.5">
          <CheckSquare className="w-5 h-5 text-[#ffd700]" />
          <div>
            <h3 className="font-bold text-[#f5ecd0] text-sm">مهام العمل المكتبي والإداري</h3>
            <p className="text-[11px] text-gray-400">
              متابعة كتابة المذكرات، الإعلانات، وسداد الرسوم والشهادات
            </p>
          </div>
        </div>

        <form onSubmit={handleAddTaskSubmit} className="bg-[#171822] border border-[#282a38] rounded-lg p-3 space-y-2.5 text-xs">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="عنوان المهمة الإدارية"
              value={taskTitle}
              onChange={e => setTaskTitle(e.target.value)}
              placeholder="مهمة جديدة (مثال: سداد رسم شهادة من الجدول)..."
              className="flex-1 bg-[#101118] border border-[#313344] rounded-lg px-3 py-1.5 text-gray-100 focus:border-[#d4af37] outline-none"
              required
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-lg bg-[#d4af37] hover:bg-[#e5bf45] text-[#0b0c10] font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة مهمة</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label="تصنيف المهمة"
              value={taskCategory}
              onChange={e => setTaskCategory(e.target.value as any)}
              className="bg-[#101118] border border-[#313344] rounded px-2 py-1 text-[11px] text-gray-200 outline-none"
            >
              <option value="مذكرة">مذكرة</option>
              <option value="إعلان">إعلان</option>
              <option value="رسوم وشهادات">رسوم وشهادات</option>
              <option value="مراجعة موكل">مراجعة موكل</option>
              <option value="إداري">إداري</option>
            </select>
            <select
              aria-label="أولوية المهمة"
              value={taskPriority}
              onChange={e => setTaskPriority(e.target.value as any)}
              className="bg-[#101118] border border-[#313344] rounded px-2 py-1 text-[11px] text-gray-200 outline-none"
            >
              <option value="عاجل">عاجل</option>
              <option value="متوسط">متوسط</option>
              <option value="عادي">عادي</option>
            </select>
            <input
              type="date"
              aria-label="تاريخ استحقاق المهمة"
              value={taskDueDate}
              onChange={e => setTaskDueDate(e.target.value)}
              className="bg-[#101118] border border-[#313344] rounded px-2 py-1 text-[11px] text-gray-200 tabular-nums outline-none"
            />
          </div>
          <select
            aria-label="ربط المهمة بدعوى"
            value={taskCaseId}
            onChange={e => setTaskCaseId(e.target.value)}
            className="w-full bg-[#101118] border border-[#313344] rounded px-2 py-1 text-[11px] text-gray-300 outline-none"
          >
            <option value="">— غير مرتبطة بدعوى محددة —</option>
            {cases.map(c => (
              <option key={c.id} value={c.id}>
                دعوى {c.caseNumber}/{c.caseYear} — {c.clientName}
              </option>
            ))}
          </select>
        </form>

        <div className="divide-y divide-[#232533] flex-1">
          {sortedTasks.length === 0 ? (
            <p className="text-center text-gray-400 text-xs py-6">لا توجد مهام مسجلة حالياً.</p>
          ) : (
            sortedTasks.map(task => {
              const linkedCase = cases.find(c => c.id === task.caseId);
              const priorityColor =
                task.priority === 'عاجل'
                  ? 'text-red-400'
                  : task.priority === 'متوسط'
                  ? 'text-amber-300'
                  : 'text-gray-400';

              return (
                <div key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      aria-label={`إتمام مهمة ${task.title}`}
                      checked={task.completed}
                      onChange={() => onToggleTask(task.id)}
                      className="mt-1 accent-[#d4af37] w-4 h-4 shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold ${
                          task.completed ? 'line-through text-gray-500' : 'text-gray-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="text-[11px] text-gray-400 flex flex-wrap items-center gap-x-2 mt-0.5 tabular-nums">
                        <span className={priorityColor}>{task.priority}</span>
                        <span>·</span>
                        <span>{task.category}</span>
                        <span>·</span>
                        <span>{task.dueDate}</span>
                        {linkedCase && (
                          <>
                            <span>·</span>
                            <span>دعوى {linkedCase.caseNumber}/{linkedCase.caseYear}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`حذف المهمة ${task.title}`}
                    className="p-1 text-gray-500 hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Fees & Judicial Expenses Ledger */}
      <div className="lg:col-span-6 bg-[#13141c] border border-[#2a2c3a] rounded-xl p-4 flex flex-col space-y-4">
        <div className="flex items-center gap-2 border-b border-[#242634] pb-2.5">
          <Wallet className="w-5 h-5 text-emerald-400" />
          <div>
            <h3 className="font-bold text-[#f5ecd0] text-sm">دفتر الأتعاب والمصروفات القضائية</h3>
            <p className="text-[11px] text-gray-400">
              متابعة الدفعات المقبوضة والمتبقي من الأتعاب ورسوم القضايا
            </p>
          </div>
        </div>

        {/* Totals Strip */}
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          <div className="bg-[#171822] border border-[#282a38] rounded-lg p-2">
            <span className="text-[10px] text-gray-400 block">إجمالي العقود</span>
            <span className="font-bold text-gray-100 tabular-nums">
              {formatCurrency(financialTotals.agreedFees)}
            </span>
          </div>
          <div className="bg-[#171822] border border-[#282a38] rounded-lg p-2">
            <span className="text-[10px] text-gray-400 block">المقبوض</span>
            <span className="font-bold text-emerald-400 tabular-nums">
              {formatCurrency(financialTotals.paidFees)}
            </span>
          </div>
          <div className="bg-[#171822] border border-[#282a38] rounded-lg p-2">
            <span className="text-[10px] text-gray-400 block">المتبقي</span>
            <span className="font-bold text-amber-300 tabular-nums">
              {formatCurrency(financialTotals.remainingFees)}
            </span>
          </div>
          <div className="bg-[#171822] border border-[#282a38] rounded-lg p-2">
            <span className="text-[10px] text-gray-400 block">مصروفات</span>
            <span className="font-bold text-sky-300 tabular-nums">
              {formatCurrency(financialTotals.expenses)}
            </span>
          </div>
        </div>

        {/* Add Transaction Form */}
        <form onSubmit={handleAddTxSubmit} className="bg-[#171822] border border-[#282a38] rounded-lg p-3 space-y-2.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="اختيار الدعوى للمعاملة المالية"
              value={txCaseId || cases[0]?.id || ''}
              onChange={e => setTxCaseId(e.target.value)}
              className="bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-100 outline-none focus:border-[#d4af37]"
              required
            >
              {cases.map(c => (
                <option key={c.id} value={c.id}>
                  دعوى {c.caseNumber}/{c.caseYear} — {c.clientName}
                </option>
              ))}
            </select>
            <select
              aria-label="نوع الحركة المالية"
              value={txType}
              onChange={e => setTxType(e.target.value as any)}
              className="bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-100 outline-none focus:border-[#d4af37]"
            >
              <option value="دفعة أتعاب">دفعة أتعاب محاماة</option>
              <option value="مصروفات قضائية">مصروفات ورسوم قضائية</option>
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <input
              type="number"
              min="1"
              aria-label="المبلغ"
              value={txAmount}
              onChange={e => setTxAmount(e.target.value)}
              placeholder="المبلغ"
              className="bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-100 tabular-nums outline-none focus:border-[#d4af37]"
              required
            />
            <input
              type="date"
              aria-label="تاريخ المعاملة"
              value={txDate}
              onChange={e => setTxDate(e.target.value)}
              className="bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-100 tabular-nums outline-none focus:border-[#d4af37]"
            />
            <button
              type="submit"
              disabled={cases.length === 0}
              className="col-span-2 sm:col-span-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>تسجيل حركة</span>
            </button>
          </div>
          <input
            type="text"
            aria-label="بيان المعاملة المالية"
            value={txDescription}
            onChange={e => setTxDescription(e.target.value)}
            placeholder="بيان الدفعة أو الرسم (مثال: رسم إيداع صحيفة / قسط ثانٍ)..."
            className="w-full bg-[#101118] border border-[#313344] rounded px-2.5 py-1.5 text-gray-100 outline-none focus:border-[#d4af37]"
          />
        </form>

        {/* Transactions List */}
        <div className="divide-y divide-[#232533] flex-1">
          {sortedTransactions.length === 0 ? (
            <p className="text-center text-gray-400 text-xs py-6">لم تُسجل أي معاملات مالية بعد.</p>
          ) : (
            sortedTransactions.map(tx => {
              const linkedCase = cases.find(c => c.id === tx.caseId);
              const isFee = tx.type === 'دفعة أتعاب';
              return (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-gray-100 truncate">
                      {tx.description}
                    </div>
                    <div className="text-[11px] text-gray-400 flex flex-wrap items-center gap-x-2 tabular-nums">
                      <span className={isFee ? 'text-emerald-400' : 'text-sky-300'}>{tx.type}</span>
                      <span>·</span>
                      <span>{tx.date}</span>
                      {linkedCase && (
                        <>
                          <span>·</span>
                          <span>
                            دعوى {linkedCase.caseNumber}/{linkedCase.caseYear} ({linkedCase.clientName})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-bold text-xs tabular-nums ${
                        isFee ? 'text-emerald-400' : 'text-sky-300'
                      }`}
                    >
                      {formatCurrency(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx.id)}
                      aria-label={`حذف الحركة المالية ${tx.description}`}
                      className="p-1 text-gray-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
