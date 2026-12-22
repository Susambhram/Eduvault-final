import React, { useMemo } from 'react';
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, LineChart, TrendingUp } from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';

export const MyProgressView: React.FC = () => {
  const {
    testAttempts,
    allResources,
    setActivePage,
    setPreviewResource,
    markResourceAccessed,
  } = useEduVault();

  const subjectSummary = useMemo(() => {
    const map = new Map<string, { subjectName: string; scores: number[]; attempts: number }>();
    testAttempts.forEach((a) => {
      const prev = map.get(a.subjectCode) || {
        subjectName: a.subjectName,
        scores: [],
        attempts: 0,
      };
      prev.scores.push(a.percentage);
      prev.attempts += 1;
      map.set(a.subjectCode, prev);
    });
    return Array.from(map.entries()).map(([code, data]) => ({
      code,
      subjectName: data.subjectName,
      attempts: data.attempts,
      average:
        data.scores.length > 0
          ? Math.round(data.scores.reduce((s, v) => s + v, 0) / data.scores.length)
          : 0,
    }));
  }, [testAttempts]);

  const topicStats = useMemo(() => {
    const map = new Map<string, { topic: string; correct: number; total: number; subjectCode: string }>();
    testAttempts.forEach((att) => {
      att.topicBreakdown.forEach((tb) => {
        const key = JSON.stringify([att.subjectCode, tb.topic]);
        const prev = map.get(key) || {
          topic: tb.topic,
          correct: 0,
          total: 0,
          subjectCode: att.subjectCode,
        };
        map.set(key, {
          topic: tb.topic,
          correct: prev.correct + tb.correct,
          total: prev.total + tb.total,
          subjectCode: att.subjectCode,
        });
      });
    });
    return Array.from(map.values()).map((val) => ({
      topic: val.topic,
      subjectCode: val.subjectCode,
      correct: val.correct,
      total: val.total,
      accuracy: val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0,
    }));
  }, [testAttempts]);

  const strengths = topicStats.filter((t) => t.accuracy >= 75);
  const needsImprovement = topicStats.filter((t) => t.accuracy < 75);

  const recommendedResources = useMemo(() => {
    const weakCodes = new Set(needsImprovement.map((t) => t.subjectCode));
    if (weakCodes.size === 0) {
      return allResources.slice(0, 3);
    }
    return allResources.filter((r) => weakCodes.has(r.subjectCode)).slice(0, 4);
  }, [allResources, needsImprovement]);

  if (testAttempts.length === 0) {
    return (
      <div className="space-y-7">
        <div className="space-y-1.5 border-b border-[var(--ev-hairline)] pb-5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Recorded Performance Analytics
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            My Progress
          </h1>
        </div>

        <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-8 sm:p-12 max-w-2xl space-y-5">
          <div className="w-12 h-12 bg-[#151A17] text-[#D4F35E] flex items-center justify-center">
            <LineChart className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[var(--ev-charcoal)]">
              No practice assessments recorded yet
            </h2>
            <p className="text-sm text-[var(--ev-muted)] leading-relaxed">
              EduVault tracks your real assessment accuracy in Cloud Firestore. Complete any timed
              practice test to inspect your score trend, subject averages, and topic focus areas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('tests')}
            className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-[#151A17] text-[#D4F35E] hover:bg-[#232b26] cursor-pointer"
          >
            <span>Go to Practice Tests</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const chronological = [...testAttempts].reverse();
  const overallAvg = Math.round(
    testAttempts.reduce((s, a) => s + a.percentage, 0) / testAttempts.length,
  );
  const highestScore = Math.max(...testAttempts.map((a) => a.percentage));

  const chartW = 560;
  const chartH = 180;
  const padX = 28;
  const padY = 20;
  const points = chronological.map((att, idx) => {
    const x =
      chronological.length === 1
        ? chartW / 2
        : padX + (idx / (chronological.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (att.percentage / 100) * (chartH - padY * 2);
    return { x, y, att };
  });
  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--ev-hairline)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ev-forest)]">
            Recorded Performance Analytics
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
            My Progress
          </h1>
          <p className="text-sm text-[var(--ev-muted)]">
            Calculated directly from your {testAttempts.length} synced practice attempt
            {testAttempts.length === 1 ? '' : 's'} in Cloud Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('tests')}
          className="px-4 py-2.5 text-xs font-semibold bg-[#151A17] text-[#D4F35E] self-start cursor-pointer"
        >
          Take Another Test
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="dark-surface lg:col-span-4 bg-[#151A17] text-[#F5F2EA] p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs uppercase tracking-wider text-[#D4F35E]">
              Recorded Summary
            </div>
            <div>
              <div className="font-display text-5xl font-bold tabular-nums">{overallAvg}%</div>
              <div className="text-xs text-[#F5F2EA]/65 mt-1">Overall Mean Score</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#F5F2EA]/14 text-xs">
            <div>
              <div className="text-[#F5F2EA]/55">Attempts</div>
              <div className="font-mono text-lg font-bold tabular-nums mt-0.5">
                {testAttempts.length}
              </div>
            </div>
            <div>
              <div className="text-[#F5F2EA]/55">Highest Score</div>
              <div className="font-mono text-lg font-bold text-[#D4F35E] tabular-nums mt-0.5">
                {highestScore}%
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
              <span>Score Trend Across Attempts</span>
            </div>
            <span className="text-xs text-[var(--ev-muted)]">0% – 100% scale</span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[360px] h-44 text-[var(--ev-charcoal)]"
              role="img"
              aria-label="Practice test score trend line chart"
            >
              {[0, 25, 50, 75, 100].map((pct) => {
                const y = chartH - padY - (pct / 100) * (chartH - padY * 2);
                return (
                  <g key={pct}>
                    <line
                      x1={padX}
                      x2={chartW - padX}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.14"
                      strokeDasharray="3 3"
                    />
                    <text x={4} y={y + 4} fontSize="10" fill="currentColor" opacity="0.55" fontFamily="JetBrains Mono">
                      {pct}
                    </text>
                  </g>
                );
              })}

              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#4B856B"
                  strokeWidth="2.5"
                  points={polylinePoints}
                />
              )}

              {points.map((p, i) => (
                <g key={p.att.id}>
                  <circle cx={p.x} cy={p.y} r="5.5" fill="#151A17" stroke="#D4F35E" strokeWidth="2" />
                  <text
                    x={p.x}
                    y={p.y - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="currentColor"
                    fontFamily="JetBrains Mono"
                  >
                    {p.att.subjectCode} ({p.att.percentage}%)
                  </text>
                  <text
                    x={p.x}
                    y={chartH - 4}
                    textAnchor="middle"
                    fontSize="9"
                    fill="currentColor"
                    opacity="0.55"
                    fontFamily="JetBrains Mono"
                  >
                    #{i + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            Subject-Wise Performance
          </h2>
          <div className="space-y-4">
            {subjectSummary.map((sub) => (
              <div key={sub.code} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ev-charcoal)]">
                    <span className="font-mono text-[var(--ev-forest)] mr-2">{sub.code}</span>
                    {sub.subjectName}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--ev-charcoal)]">
                    {sub.average}% ({sub.attempts} attempt{sub.attempts === 1 ? '' : 's'})
                  </span>
                </div>
                <div className="h-2.5 bg-[var(--ev-surface)] overflow-hidden">
                  <div className="h-full bg-[var(--ev-forest)]" style={{ width: `${sub.average}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline)] p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            Topic Strengths &amp; Focus Areas
          </h2>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-forest)]">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Strengths (≥ 75% accuracy)</span>
            </div>
            {strengths.length === 0 ? (
              <p className="text-xs text-[var(--ev-muted)]">
                Score 75% or above in a topic to mark it as a recorded strength.
              </p>
            ) : (
              <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-hairline)]">
                {strengths.map((t) => (
                  <div key={`${t.subjectCode}-${t.topic}`} className="px-3.5 py-2.5 flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[var(--ev-forest)]">{t.subjectCode}</strong> · {t.topic}
                    </span>
                    <span className="font-mono tabular-nums font-semibold">{t.accuracy}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-copper)]">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
              <span>Areas Needing Improvement (&lt; 75% accuracy)</span>
            </div>
            {needsImprovement.length === 0 ? (
              <p className="text-xs text-[var(--ev-muted)]">
                No low-accuracy topics flagged in recorded attempts.
              </p>
            ) : (
              <div className="divide-y divide-[var(--ev-hairline)] border border-[var(--ev-copper)]/35 bg-[var(--ev-copper)]/6">
                {needsImprovement.map((t) => (
                  <div key={`${t.subjectCode}-${t.topic}`} className="px-3.5 py-2.5 flex justify-between text-xs">
                    <span>
                      <strong className="font-mono text-[var(--ev-copper)]">{t.subjectCode}</strong> · {t.topic}
                    </span>
                    <span className="font-mono tabular-nums font-semibold">{t.accuracy}%</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="space-y-4">
        <div className="border-b border-[var(--ev-hairline)] pb-3">
          <h2 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
            Recommended Study Materials
          </h2>
          <p className="text-xs text-[var(--ev-muted)]">
            Matched to your recorded test subjects for targeted review
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {recommendedResources.map((res) => (
            <div
              key={res.id}
              className="p-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] flex flex-col justify-between gap-4 ev-card-lift"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[var(--ev-forest)] font-semibold">
                  {res.subjectCode} · {res.category}
                </div>
                <div className="font-display text-sm font-bold text-[var(--ev-charcoal)] line-clamp-2">
                  {res.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  markResourceAccessed(res.id);
                  setPreviewResource(res);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ev-charcoal)] hover:text-[var(--ev-forest)] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Material →</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
