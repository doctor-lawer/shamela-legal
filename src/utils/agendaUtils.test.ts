import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToISO,
  applySessionRollover,
  buildArabicMonthGrid,
  calculateStatutoryDeadline,
  computeAgendaFinancialTotals,
  computeCaseFinancials,
  diffDaysISO,
  getDeadlineUrgency,
} from './agendaUtils';
import { AgendaData } from '../types/agenda';

test('calculateStatutoryDeadline computes 40-day appeal and distance days accurately', () => {
  // 2025-05-01 + 40 days = 2025-06-10 (Tuesday)
  const res = calculateStatutoryDeadline('2025-05-01', 40, 0, true);
  assert.equal(res.dueDate, '2025-06-10');
  assert.equal(res.totalDays, 40);
  assert.equal(res.extendedFromWeekend, false);

  // With 2 distance days -> 2025-06-12 (Thursday)
  const resDist = calculateStatutoryDeadline('2025-05-01', 40, 2, true);
  assert.equal(resDist.dueDate, '2025-06-12');
  assert.equal(resDist.totalDays, 42);
});

test('calculateStatutoryDeadline shifts Friday due dates to Saturday', () => {
  // 2025-05-03 + 41 days = 2025-06-13 (Friday) -> shifted to 2025-06-14 (Saturday)
  const res = calculateStatutoryDeadline('2025-05-03', 41, 0, true);
  assert.equal(res.extendedFromWeekend, true);
  assert.equal(res.originalDayName, 'الجمعة');
  assert.equal(res.finalDayName, 'السبت');
  assert.equal(res.dueDate, '2025-06-14');
});

test('getDeadlineUrgency classifies overdue, today, urgent, upcoming, and completed states', () => {
  const ref = '2025-05-10';
  assert.equal(
    getDeadlineUrgency({ dueDate: '2025-05-09', completed: false }, ref).level,
    'overdue'
  );
  assert.equal(
    getDeadlineUrgency({ dueDate: '2025-05-10', completed: false }, ref).level,
    'today'
  );
  assert.equal(
    getDeadlineUrgency({ dueDate: '2025-05-14', completed: false }, ref).level,
    'urgent'
  );
  assert.equal(
    getDeadlineUrgency({ dueDate: '2025-05-25', completed: false }, ref).level,
    'upcoming'
  );
  assert.equal(
    getDeadlineUrgency({ dueDate: '2025-05-01', completed: true }, ref).level,
    'completed'
  );
  assert.equal(diffDaysISO('2025-05-15', '2025-05-10'), 5);
  assert.equal(addDaysToISO('2025-05-10', -2), '2025-05-08');
});

test('applySessionRollover updates session decision, creates next session, updates case status, and adds follow-up task', () => {
  const sampleAgenda: AgendaData = {
    clients: [],
    cases: [
      {
        id: 'case-1',
        caseNumber: '1200',
        caseYear: '2025',
        courtDegree: 'ابتدائي',
        courtName: 'محكمة شمال القاهرة',
        circuit: 'الدائرة 5 مدني',
        subject: 'فسخ عقد بيع',
        clientName: 'شركة النور',
        clientRole: 'مدعي',
        opponentName: 'محمد حسن',
        status: 'متداولة',
        agreedFees: 15000,
        createdAt: 1000,
        updatedAt: 1000,
      },
    ],
    sessions: [
      {
        id: 'sess-1',
        caseId: 'case-1',
        sessionDate: '2025-05-10',
        courtName: 'محكمة شمال القاهرة',
        circuit: 'الدائرة 5 مدني',
        requiredAction: 'تقديم أصل العقد',
        status: 'قادمة',
        assignedLawyer: 'أ. كريم',
        createdAt: 1000,
      },
    ],
    deadlines: [],
    tasks: [],
    transactions: [],
  };

  const nextAgenda = applySessionRollover(
    sampleAgenda,
    {
      sessionId: 'sess-1',
      decision: 'تأجيل لتقديم المذكرات',
      nextSessionDate: '2025-05-24',
      nextRequiredAction: 'إيداع مذكرة الرد',
      nextCaseStatus: 'متداولة',
      createFollowUpTask: true,
    },
    9999
  );

  assert.equal(nextAgenda.sessions.length, 2);
  const oldSess = nextAgenda.sessions.find(s => s.id === 'sess-1');
  const newSess = nextAgenda.sessions.find(s => s.id === 'sess-9999');
  assert.equal(oldSess?.status, 'منعقدة / مؤجلة');
  assert.equal(oldSess?.decision, 'تأجيل لتقديم المذكرات');
  assert.equal(newSess?.sessionDate, '2025-05-24');
  assert.equal(newSess?.requiredAction, 'إيداع مذكرة الرد');
  assert.equal(nextAgenda.tasks.length, 1);
  assert.equal(nextAgenda.tasks[0].dueDate, '2025-05-22');
});

test('computeCaseFinancials & computeAgendaFinancialTotals sum fees and expenses accurately', () => {
  const cases = [
    { id: 'c1', agreedFees: 20000 },
    { id: 'c2', agreedFees: 10000 },
  ] as any;
  const txs = [
    { id: 't1', caseId: 'c1', type: 'دفعة أتعاب', amount: 8000, date: '2025-05-01', description: '', createdAt: 1 },
    { id: 't2', caseId: 'c1', type: 'مصروفات قضائية', amount: 1200, date: '2025-05-02', description: '', createdAt: 2 },
    { id: 't3', caseId: 'c2', type: 'دفعة أتعاب', amount: 4000, date: '2025-05-03', description: '', createdAt: 3 },
  ] as any;

  const c1Fin = computeCaseFinancials(cases[0], txs);
  assert.equal(c1Fin.paidFees, 8000);
  assert.equal(c1Fin.remainingFees, 12000);
  assert.equal(c1Fin.expenses, 1200);

  const totals = computeAgendaFinancialTotals(cases, txs);
  assert.equal(totals.agreedFees, 30000);
  assert.equal(totals.paidFees, 12000);
  assert.equal(totals.remainingFees, 18000);
  assert.equal(totals.expenses, 1200);
});

test('buildArabicMonthGrid produces 42 cells with accurate session and deadline counts', () => {
  const cells = buildArabicMonthGrid(
    2025,
    4, // May 2025
    [
      {
        id: 's1',
        caseId: 'c1',
        sessionDate: '2025-05-10',
        courtName: 'X',
        circuit: 'Y',
        requiredAction: 'Z',
        status: 'قادمة',
        createdAt: 1,
      },
    ],
    [
      {
        id: 'd1',
        title: 'استئناف',
        ruleId: 'civil_appeal_40',
        triggerDate: '2025-04-01',
        baseDays: 40,
        distanceDays: 0,
        dueDate: '2025-05-11',
        completed: false,
        createdAt: 1,
      },
    ]
  );

  assert.equal(cells.length, 42);
  const may10 = cells.find(c => c.isoDate === '2025-05-10');
  const may11 = cells.find(c => c.isoDate === '2025-05-11');
  assert.equal(may10?.sessionsCount, 1);
  assert.equal(may11?.deadlinesCount, 1);
});
