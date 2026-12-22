import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { PracticeTest, TestAttempt, TopicBreakdown } from '../../types/eduvault';

export const PracticeTestsView: React.FC = () => {
  const { appData, recordTestAttempt, setActivePage, addToast } = useEduVault();
  const { practiceTests: PRACTICE_TESTS } = appData;

  const [activeTest, setActiveTest] = useState<PracticeTest | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    attempt: TestAttempt;
    userAnswers: Record<string, number>;
  } | null>(null);
  const hasAutoSubmittedRef = useRef(false);
  const answersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const startTest = (test: PracticeTest) => {
    if (!test.questions || test.questions.length === 0) {
      addToast('error', 'This practice test has no questions available yet.');
      return;
    }
    hasAutoSubmittedRef.current = false;
    setActiveTest(test);
    setCurrentIdx(0);
    setAnswers({});
    setSecondsLeft(Math.max(60, (test.durationMinutes || 10) * 60));
    setConfirmSubmitOpen(false);
    setSubmittedResult(null);
  };

  const finishAndGrade = (
    test: PracticeTest,
    currentAnswers: Record<string, number>,
    remainingSec: number,
  ) => {
    const totalQ = test.questions.length;
    if (totalQ === 0) {
      addToast('error', 'Unable to grade an empty practice test.');
      setActiveTest(null);
      return;
    }

    let correctCount = 0;
    const topicMap = new Map<string, { correct: number; total: number }>();

    test.questions.forEach((q) => {
      const picked = currentAnswers[q.id];
      const isRight = picked === q.correctIndex;
      if (isRight) correctCount += 1;

      const prev = topicMap.get(q.topic) || { correct: 0, total: 0 };
      topicMap.set(q.topic, {
        correct: prev.correct + (isRight ? 1 : 0),
        total: prev.total + 1,
      });
    });

    const topicBreakdown: TopicBreakdown[] = Array.from(topicMap.entries()).map(([topic, data]) => ({
      topic,
      correct: data.correct,
      total: data.total,
      accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
    }));

    const percentage = Math.round((correctCount / totalQ) * 100);
    const totalDuration = Math.max(60, (test.durationMinutes || 10) * 60);

    const attempt: TestAttempt = {
      id: `att-${Date.now()}`,
      testId: test.id,
      testTitle: test.title,
      subjectCode: test.subjectCode,
      subjectName: test.subjectName,
      score: correctCount,
      totalQuestions: totalQ,
      percentage,
      durationSecondsUsed: Math.min(14400, Math.max(1, totalDuration - remainingSec)),
      completedAt: new Date().toISOString(),
      topicBreakdown,
    };

    recordTestAttempt(attempt).catch((err) => {
      console.warn('Could not sync test attempt to Firestore:', err);
      addToast(
        'error',
        'Score calculated locally, but could not sync to Cloud Firestore right now.',
      );
    });
    setConfirmSubmitOpen(false);
    setSubmittedResult({ attempt, userAnswers: currentAnswers });
  };

  useEffect(() => {
    if (!activeTest || submittedResult) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTest, submittedResult]);

  useEffect(() => {
    if (activeTest && !submittedResult && secondsLeft === 0 && !hasAutoSubmittedRef.current) {
      hasAutoSubmittedRef.current = true;
      finishAndGrade(activeTest, answersRef.current, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, activeTest, submittedResult]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const answeredCount = useMemo(() => {
    if (!activeTest) return 0;
    return activeTest.questions.filter((q) => answers[q.id] !== undefined).length;
  }, [activeTest, answers]);

  if (activeTest && submittedResult) {
    const { attempt, userAnswers } = submittedResult;
    return (
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="bg-[#151A17] text-[#F5F2EA] p-7 sm:p-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-[#D4F35E]">
                {attempt.subjectCode} · {attempt.subjectName}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                Assessment Completed
              </h1>
            </div>
            <div className="text-right">
              <div className="font-display text-4xl sm:text-5xl font-bold text-[#D4F35E] tabular-nums">
                {attempt.percentage}%
              </div>
              <div className="text-xs text-[#F5F2EA]/70 tabular-nums">
                {attempt.score} / {attempt.totalQuestions} correct ·{' '}
                {Math.round(attempt.durationSecondsUsed)}s elapsed
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#F5F2EA]/14">
            <button
              type="button"
              onClick={() => setActivePage('progress')}
              className="px-5 py-2.5 text-xs font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e5fb91] cursor-pointer"
            >
              Open My Progress Analytics
            </button>
            <button
              type="button"
              onClick={() => startTest(activeTest)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-[#F5F2EA]/25 text-[#F5F2EA] hover:border-[#D4F35E] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retake Test</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTest(null);
                setSubmittedResult(null);
              }}
              className="px-4 py-2.5 text-xs font-medium text-[#F5F2EA]/80 hover:text-[#F5F2EA] cursor-pointer"
            >
              Back to All Tests
            </button>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            Topic-Wise Breakdown
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {attempt.topicBreakdown.map((tb) => (
              <div
                key={tb.topic}
                className="p-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{tb.topic}</span>
                  <span className="font-mono tabular-nums text-[var(--ev-forest)]">
                    {tb.correct}/{tb.total} ({tb.accuracy}%)
                  </span>
                </div>
                <div className="h-2 bg-[var(--ev-surface-elevated)] overflow-hidden">
                  <div className="h-full bg-[var(--ev-forest)]" style={{ width: `${tb.accuracy}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">Answer Review</h2>
          <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)] bg-[var(--ev-surface-elevated)]">
            {activeTest.questions.map((q, idx) => {
              const picked = userAnswers[q.id];
              const isCorrect = picked === q.correctIndex;
              return (
                <div key={q.id} className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[var(--ev-muted)]">
                      Q{idx + 1} · {q.topic}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isCorrect ? 'text-[var(--ev-forest)]' : 'text-[var(--ev-copper)]'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Incorrect</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="font-medium text-sm text-[var(--ev-charcoal)]">{q.prompt}</div>
                  <div className="text-xs space-y-1">
                    <div>
                      Your answer:{' '}
                      <span className="font-semibold">
                        {picked !== undefined ? q.options[picked] : 'Unanswered'}
                      </span>
                    </div>
                    {!isCorrect && (
                      <div className="text-[var(--ev-forest)]">
                        Correct answer: <span className="font-semibold">{q.options[q.correctIndex]}</span>
                      </div>
                    )}
                    <p className="text-[var(--ev-muted)] pt-1">{q.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (activeTest) {
    const safeIdx = Math.min(currentIdx, Math.max(0, activeTest.questions.length - 1));
    const q = activeTest.questions[safeIdx];
    if (!q) {
      return (
        <div className="p-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] space-y-4">
          <p className="text-sm text-[var(--ev-muted)]">No questions found for this test.</p>
          <button
            type="button"
            onClick={() => setActiveTest(null)}
            className="px-4 py-2 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
          >
            Back to Practice Tests
          </button>
        </div>
      );
    }
    const progressPct = Math.round(((safeIdx + 1) / activeTest.questions.length) * 100);

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-[#151A17] text-[#F5F2EA] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#D4F35E]">
              {activeTest.subjectCode} · {activeTest.subjectName}
            </div>
            <h1 className="font-display text-lg font-bold">{activeTest.title}</h1>
          </div>

          <div className="flex items-center gap-5">
            <div
              className={`inline-flex items-center gap-2 font-mono text-base font-bold tabular-nums px-3 py-1.5 border ${
                secondsLeft <= 60
                  ? 'border-[#B8734A] text-[#B8734A]'
                  : 'border-[#F5F2EA]/20 text-[#D4F35E]'
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="px-4 py-2 text-xs font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e5fb91] cursor-pointer"
            >
              Submit Test
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-[var(--ev-muted)] tabular-nums">
            <span>
              Question {currentIdx + 1} of {activeTest.questions.length}
            </span>
            <span>
              {answeredCount} of {activeTest.questions.length} answered
            </span>
          </div>
          <div className="h-1.5 bg-[var(--ev-surface)] overflow-hidden">
            <div className="h-full bg-[var(--ev-forest)]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] p-6 sm:p-8 space-y-6">
            <div className="text-xs font-mono uppercase tracking-wider text-[var(--ev-forest)]">
              Topic: {q.topic}
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--ev-charcoal)] leading-snug">
              {q.prompt}
            </h2>

            <div className="space-y-3" role="radiogroup" aria-label={`Options for question ${currentIdx + 1}`}>
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={`${q.id}-${idx}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left p-4 border text-sm transition-colors flex items-start gap-3 cursor-pointer ${
                      selected
                        ? 'bg-[#151A17] text-[#F5F2EA] border-[#151A17]'
                        : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)] hover:border-[var(--ev-forest)]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 border shrink-0 ${
                        selected
                          ? 'bg-[#D4F35E] text-[#151A17] border-[#D4F35E]'
                          : 'border-[var(--ev-hairline-strong)] text-[var(--ev-muted)]'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[var(--ev-hairline)]">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>

              {currentIdx < activeTest.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#151A17] text-[#F5F2EA] hover:bg-[var(--ev-forest)] cursor-pointer"
                >
                  <span>Next Question</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold bg-[#D4F35E] text-[#151A17] cursor-pointer"
                >
                  <span>Review &amp; Submit</span>
                </button>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-5 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-charcoal)]">
              Question Navigator
            </div>
            <div className="grid grid-cols-5 gap-2">
              {activeTest.questions.map((item, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = answers[item.id] !== undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-10 font-mono text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                      isCurrent
                        ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                        : isAnswered
                          ? 'bg-[var(--ev-forest)] text-[#FAF8F3] border-[var(--ev-forest)]'
                          : 'bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setActiveTest(null)}
              className="w-full py-2 text-xs font-medium text-[var(--ev-copper)] hover:underline cursor-pointer"
            >
              Exit Test Without Saving
            </button>
          </aside>
        </div>

        {confirmSubmitOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#151A17]/75 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-confirm-title"
          >
            <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 id="submit-confirm-title" className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                    Submit Practice Assessment?
                  </h3>
                  <p className="text-xs text-[var(--ev-muted)]">
                    You have answered {answeredCount} of {activeTest.questions.length} questions.
                    Your score and topic breakdown will sync to Cloud Firestore.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[var(--ev-hairline-strong)] text-[var(--ev-charcoal)] cursor-pointer"
                >
                  Continue Test
                </button>
                <button
                  type="button"
                  onClick={() => finishAndGrade(activeTest, answers, secondsLeft)}
                  className="px-5 py-2 text-xs font-semibold bg-[#151A17] text-[#D4F35E] cursor-pointer"
                >
                  Confirm &amp; Grade
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="space-y-1.5 border-b border-[var(--ev-hairline)] pb-5">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
          Diagnostic Assessment
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
          Practice Tests
        </h1>
        <p className="text-sm text-[var(--ev-muted)]">
          Timed subject assessments with instant scoring and Firebase-synced topic analytics.
        </p>
      </div>

      {PRACTICE_TESTS.length === 0 ? (
        <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-8 text-center space-y-1.5">
          <div className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
            No Practice Tests Available Yet
          </div>
          <p className="text-sm text-[var(--ev-muted)]">
            Your department has not published any timed assessments yet. Check back after syllabus updates.
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {PRACTICE_TESTS.map((test) => (
          <article
            key={test.id}
            className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 flex flex-col justify-between gap-6 ev-card-lift"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-[var(--ev-forest)] font-semibold">
                <span>
                  {test.subjectCode} · {test.semester}
                </span>
                <span className="tabular-nums">
                  {test.questions.length} Qs · {test.durationMinutes} min
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">{test.title}</h2>
              <p className="text-sm text-[var(--ev-muted)] leading-relaxed">{test.description}</p>
            </div>

            <div className="pt-4 border-t border-[var(--ev-hairline)] flex items-center justify-between">
              <span className="text-xs text-[var(--ev-muted)]">Cross-device score tracking</span>
              <button
                type="button"
                onClick={() => startTest(test)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] hover:bg-[#232b26] transition-colors cursor-pointer ev-tactile-btn"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Start Test</span>
              </button>
            </div>
          </article>
        ))}
      </div>
      )}
    </div>
  );
};
