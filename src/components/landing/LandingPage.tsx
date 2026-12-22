import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardList,
  Code2,
  Database,
  FileText,
  FolderTree,
  LineChart,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { LandingHeader } from './LandingHeader';
import { ArchitecturalVaultScene } from '../three/ArchitecturalVaultScene';
import { useEduVault } from '../../context/EduVaultContext';

interface LandingPageProps {
  onOpenAuth: () => void;
  reducedMotion?: boolean;
}

const SHOWCASE_TABS = [
  { id: 'library', label: 'Academic Library', icon: BookOpen },
  { id: 'assistant', label: 'AI Study Assistant', icon: Bot },
  { id: 'practice', label: 'Practice Tests', icon: ClipboardList },
  { id: 'progress', label: 'Performance Insights', icon: LineChart },
] as const;

const InteractiveTiltCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
  reducedMotion?: boolean;
}> = ({ children, className = '', id, reducedMotion = false }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    cardRef.current.style.transform = `perspective(1000px) rotateX(${(-y * 3.2).toFixed(2)}deg) rotateY(${(x * 3.2).toFixed(2)}deg) translateY(-2px)`;
  };

  const handleLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
  };

  return (
    <div
      id={id}
      ref={cardRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  reducedMotion = false,
}) => {
  const { appData, allResources: resources, assignments, announcements, testAttempts } = useEduVault();
  const PROJECT_CONTEXT = appData.projectContext;
  const SUBJECTS = appData.subjects;
  const [scrollProgress, setScrollProgress] = useState(0);
  const [transformMode, setTransformMode] = useState<'scattered' | 'organized'>('organized');
  const [showcaseTab, setShowcaseTab] = useState<'library' | 'assistant' | 'practice' | 'progress'>('library');
  const [demoAnswerIdx, setDemoAnswerIdx] = useState<number | null>(null);
  const [demoPromptIdx, setDemoPromptIdx] = useState(0);

  const demoPrompts = appData.suggestedPrompts.map((query) => {
    const subjectCode = SUBJECTS.find((subject) =>
      query.toLowerCase().includes(subject.code.toLowerCase()),
    )?.code;
    const resource = resources.find((item) => item.subjectCode === subjectCode) ?? resources[0];
    return {
      q: query,
      a:
        resource?.description ||
        resource?.previewContent.slice(0, 320) ||
        'Add academic resources to the library to surface live syllabus excerpts here.',
      ref: resource?.title ?? 'No related resource indexed',
    };
  });
  const activeDemoPrompt = demoPrompts[demoPromptIdx] ?? demoPrompts[0];
  const previewTest = appData.practiceTests[0];
  const previewQuestion = previewTest?.questions[0];
  const featuredLab = resources.find(
    (resource) => resource.category === 'Laboratory Programs' && resource.codeSnippet,
  );
  const topicProgress = useMemo(() => {
    const topics = new Map<string, { correct: number; total: number }>();
    for (const attempt of testAttempts) {
      for (const topic of attempt.topicBreakdown) {
        const key = `${attempt.subjectCode} · ${topic.topic}`;
        const current = topics.get(key) ?? { correct: 0, total: 0 };
        topics.set(key, {
          correct: current.correct + topic.correct,
          total: current.total + topic.total,
        });
      }
    }
    return Array.from(topics.entries()).map(([topic, result]) => ({
      topic,
      pct: result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0,
    }));
  }, [testAttempts]);

  useEffect(() => {
    if (reducedMotion) return;
    const onScroll = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      setScrollProgress(Math.min(Math.max(window.scrollY / (maxScroll * 0.35), 0), 1));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [reducedMotion]);

  return (
    <div id="top" className="min-h-screen bg-[var(--ev-ivory)] text-[var(--ev-charcoal)]">
      <LandingHeader onOpenAuth={onOpenAuth} />

      {/* 1. SEAMLESS INTERACTIVE 3D HERO */}
      <section className="dark-surface relative min-h-[640px] lg:min-h-[720px] bg-[#151A17] text-[#F5F2EA] pt-28 pb-20 lg:pt-32 lg:pb-24 overflow-hidden flex items-center">
        <div className="absolute inset-0 z-0">
          <ArchitecturalVaultScene
            reducedMotion={reducedMotion}
            scrollProgress={scrollProgress}
          />
        </div>

        <div
          className="absolute inset-0 z-[1] pointer-events-none bg-gradient-to-r from-[#151A17] via-[#151A17]/86 to-[#151A17]/15 lg:via-[#151A17]/76 lg:to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1360px] w-full mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pointer-events-none">
          <div className="lg:col-span-6 space-y-7 pointer-events-auto">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#D4F35E]">
              {PROJECT_CONTEXT.institution} · {PROJECT_CONTEXT.cohort}
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[62px] font-bold leading-[1.03] tracking-tight text-[#F5F2EA] text-balance">
              The whole semester. One clear system.
            </h1>

            <p className="text-base sm:text-lg text-[#F5F2EA]/82 max-w-xl leading-relaxed">
              {PROJECT_CONTEXT.productName} unifies notes, previous question papers, executable C &amp; Python lab
              programs, deadlines, and Gemini tutoring across web and native Android with real-time Firebase sync.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1 pointer-events-auto">
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e5fb91] transition-colors cursor-pointer ev-tactile-btn"
              >
                <span>Enter {PROJECT_CONTEXT.productName} Workspace</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#overview"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium border border-[#F5F2EA]/28 text-[#F5F2EA] hover:border-[#D4F35E] hover:text-[#D4F35E] transition-colors"
                style={{ backgroundColor: 'rgba(21, 26, 23, 0.58)' }}
              >
                <span>Explore architecture</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="pt-6 border-t border-[#F5F2EA]/14 grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs">
              <div>
                <div className="text-[#F5F2EA]/55 uppercase tracking-wider">Academic Scope</div>
                <div className="mt-1 font-medium text-[#F5F2EA] tabular-nums">
                  {appData.branches.length} Branches · {SUBJECTS.length} Core Subjects
                </div>
              </div>
              <div>
                <div className="text-[#F5F2EA]/55 uppercase tracking-wider">Course Context</div>
                <div className="mt-1 font-medium text-[#F5F2EA] tabular-nums">
                  {PROJECT_CONTEXT.courseCode} · {PROJECT_CONTEXT.academicYear}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-[#F5F2EA]/55 uppercase tracking-wider">Project Guide</div>
                <div className="mt-1 font-medium text-[#F5F2EA]">{PROJECT_CONTEXT.guide}</div>
              </div>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-6 h-[460px]" aria-hidden="true" />
        </div>
      </section>

      {/* 2. PROBLEM & SOLUTION TRANSFORMATION SEQUENCE */}
      <section
        id="overview"
        className="py-20 lg:py-28 bg-[var(--ev-ivory)] border-b border-[var(--ev-hairline)] arch-grid-light"
      >
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-12">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ev-forest)]">
                01. The Academic Friction
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--ev-charcoal)] text-balance">
                From informal chat threads to a structured academic index.
              </h2>
            </div>
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
              <div
                className="inline-flex p-1 bg-[var(--ev-surface)] border border-[var(--ev-hairline)]"
                role="tablist"
                aria-label="Workflow comparison"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={transformMode === 'scattered'}
                  onClick={() => setTransformMode('scattered')}
                  className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    transformMode === 'scattered'
                      ? 'bg-[#151A17] text-[#F5F2EA]'
                      : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                  }`}
                >
                  Informal Channels
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={transformMode === 'organized'}
                  onClick={() => setTransformMode('organized')}
                  className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    transformMode === 'organized'
                      ? 'bg-[#151A17] text-[#D4F35E]'
                      : 'text-[var(--ev-muted)] hover:text-[var(--ev-charcoal)]'
                  }`}
                >
                  {PROJECT_CONTEXT.productName} Taxonomy
                </button>
              </div>
            </div>
          </div>

          {transformMode === 'scattered' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  source: 'Academic Resources',
                  issue: 'Unindexed forwards buried under conversation',
                  example: `${resources.length} resources · ${appData.resourceCategories.length} categories`,
                },
                {
                  source: 'Assignments',
                  issue: 'Duplicate lab submissions & missed syllabus updates',
                  example: `${assignments.length} tracked tasks · synced per student`,
                },
                {
                  source: 'Announcements',
                  issue: 'Outdated question papers from non-matching schemes',
                  example: `${announcements.length} faculty notices · ${appData.academicYears.length} academic years`,
                },
              ].map((item) => (
                <div
                  key={item.source}
                  className="bg-[var(--ev-surface)] border border-[var(--ev-copper)]/45 p-7 flex flex-col justify-between gap-6"
                >
                  <div className="space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-copper)]">
                      Fragmented Source
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[var(--ev-charcoal)]">
                      {item.source}
                    </h3>
                    <p className="text-sm text-[var(--ev-muted)]">{item.issue}</p>
                  </div>
                  <div className="pt-4 border-t border-[var(--ev-hairline)] font-mono text-xs text-[var(--ev-muted)] tabular-nums">
                    {item.example}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#151A17] text-[#F5F2EA] border border-[#151A17] p-6 sm:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-4 space-y-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D4F35E]">
                    Four-Tier Hierarchy
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold">
                    Every document resolved in four deterministic coordinates.
                  </h3>
                  <p className="text-sm text-[#F5F2EA]/75 leading-relaxed">
                    Faculty classify every upload once in Firebase Storage &amp; Firestore. Students filter
                    instantly across branch, academic year, semester, and subject code.
                  </p>
                  <div className="pt-2 space-y-2 text-xs font-mono text-[#D4F35E]">
                    <div>Branch → {appData.branches[0] ?? 'Computer Science'}</div>
                    <div>Year → {appData.academicYears[0] ?? '2026-27'}</div>
                    <div>Semester → {appData.semesters[0] ?? 'Semester 1'}</div>
                    <div>
                      Subjects → {SUBJECTS.slice(0, 5).map((s) => s.code).join(' · ')}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#F5F2EA]/14 border border-[#F5F2EA]/14">
                  {SUBJECTS.slice(0, 8).map((sub) => (
                    <div
                      key={sub.code}
                      className="bg-[#151A17] p-5 flex items-start justify-between gap-4 hover:bg-[#1e2621] transition-colors"
                    >
                      <div>
                        <div className="font-mono text-xs text-[#D4F35E]">{sub.code}</div>
                        <div className="font-display text-lg font-semibold mt-1 text-[#F5F2EA]">
                          {sub.name}
                        </div>
                        <div className="text-xs text-[#F5F2EA]/60 mt-1 tabular-nums">
                          {sub.semester} · {sub.credits} Credits
                        </div>
                      </div>
                      <FolderTree className="w-4 h-4 text-[#B8734A] shrink-0 mt-1" aria-hidden="true" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. DIFFERENTIATED FEATURE STORYTELLING */}
      <section id="resources" className="py-20 lg:py-28 bg-[var(--ev-ivory)]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 space-y-16">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ev-forest)]">
              02. Core Capabilities
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[var(--ev-charcoal)] text-balance">
              Six dedicated workflows built for semester-long preparation.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <InteractiveTiltCard
              reducedMotion={reducedMotion}
              className="lg:col-span-7 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)] p-7 sm:p-9 flex flex-col justify-between gap-8"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                    Academic Library &amp; PDF.js Viewer
                  </span>
                  <BookOpen className="w-5 h-5 text-[var(--ev-charcoal)]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ev-charcoal)]">
                  Notes &amp; reference materials with page-by-page document rendering.
                </h3>
                <p className="text-sm sm:text-base text-[var(--ev-muted)] max-w-xl">
                  Filter across {appData.branches.join(', ')}. Inspect PDFs at custom zoom levels, convert Office
                  decks for preview, bookmark modules, and download original files.
                </p>
              </div>
              <div className="border-t border-[var(--ev-hairline)] pt-5 space-y-2.5">
                {resources.slice(0, 3).map((res) => (
                  <div
                    key={res.id}
                    className="flex items-center justify-between gap-4 py-2 border-b border-[var(--ev-hairline)] last:border-b-0 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--ev-charcoal)] truncate">{res.title}</div>
                      <div className="text-xs text-[var(--ev-muted)]">
                        {res.subjectCode} · {res.semester} · {res.category}
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[var(--ev-forest)] shrink-0">
                      {res.fileType}
                    </span>
                  </div>
                ))}
              </div>
            </InteractiveTiltCard>

            <InteractiveTiltCard
              reducedMotion={reducedMotion}
              className="lg:col-span-5 bg-[#151A17] text-[#F5F2EA] p-7 sm:p-9 flex flex-col justify-between gap-6 border border-[#151A17] hover:border-[#D4F35E]/45"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#D4F35E]">
                    Interactive Lab Sandbox
                  </span>
                  <Code2 className="w-5 h-5 text-[#D4F35E]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl font-bold">
                  Run C, C++, &amp; Python lab programs directly in the workspace.
                </h3>
                <p className="text-sm text-[#F5F2EA]/75">
                  Browse faculty-verified lab programs with standard input support, execution latency, and source export.
                </p>
              </div>
              <pre className="bg-[#0D110F] border border-[#F5F2EA]/12 p-4 text-xs font-mono text-[#D4F35E]/95 overflow-x-auto leading-relaxed">
                {featuredLab?.codeSnippet?.slice(0, 260) || '#include <stdio.h>\nint main() { return 0; }'}
              </pre>
            </InteractiveTiltCard>

            <InteractiveTiltCard
              reducedMotion={reducedMotion}
              className="lg:col-span-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)] p-7 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-copper)]">
                  Previous &amp; Model Papers
                </span>
                <FileText className="w-5 h-5 text-[var(--ev-charcoal)]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Dedicated Examination Paper Index
              </h3>
              <p className="text-sm text-[var(--ev-muted)]">
                Previous and model papers indexed by subject, semester, and academic year (
                {appData.academicYears.join(', ')}).
              </p>
            </InteractiveTiltCard>

            <InteractiveTiltCard
              reducedMotion={reducedMotion}
              className="lg:col-span-4 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)] p-7 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                  Assignments &amp; Notices
                </span>
                <CheckCircle2 className="w-5 h-5 text-[var(--ev-charcoal)]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                Deadlines &amp; Faculty Announcements
              </h3>
              <p className="text-sm text-[var(--ev-muted)]">
                Track {assignments.length} assignments and read {announcements.length} faculty announcements synced per account.
              </p>
            </InteractiveTiltCard>

            <InteractiveTiltCard
              id="assistant"
              reducedMotion={reducedMotion}
              className="lg:col-span-4 bg-[#2D5443] text-[#F5F2EA] p-7 space-y-3 border border-[#2D5443] hover:border-[#D4F35E]/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#D4F35E]">
                  Gemini AI Study Assistant
                </span>
                <Bot className="w-5 h-5 text-[#D4F35E]" aria-hidden="true" />
              </div>
              <h3 className="font-display text-xl font-bold">
                Multi-Turn Syllabus Tutoring
              </h3>
              <p className="text-sm text-[#F5F2EA]/85">
                Server-proxied Gemini tutoring grounded in live {SUBJECTS.length}-subject Firestore catalog context.
              </p>
            </InteractiveTiltCard>
          </div>
        </div>
      </section>

      {/* 4. INTERACTIVE PRODUCT INTERFACE SHOWCASE */}
      <section id="practice" className="py-20 lg:py-28 bg-[var(--ev-surface)] border-y border-[var(--ev-hairline)]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ev-forest)]">
                03. Interface Preview
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)]">
                Inspect the academic command center before signing in.
              </h2>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product interface previews">
              {SHOWCASE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = showcaseTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setShowcaseTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#151A17] text-[#D4F35E]'
                        : 'bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-[var(--ev-surface-elevated)] border border-[var(--ev-hairline-strong)] shadow-sm overflow-hidden">
            <div className="bg-[#151A17] text-[#F5F2EA] px-5 py-3 flex items-center justify-between text-xs">
              <span className="font-mono text-[#D4F35E]">
                {PROJECT_CONTEXT.productName} Workspace · Live Preview
              </span>
              <span className="text-[#F5F2EA]/65 hidden sm:inline">
                {PROJECT_CONTEXT.institution} · {PROJECT_CONTEXT.cohort}
              </span>
            </div>

            <div className="p-6 sm:p-8">
              {showcaseTab === 'library' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--ev-hairline)]">
                    <div>
                      <h3 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                        Study Resource Index
                      </h3>
                      <p className="text-xs text-[var(--ev-muted)]">
                        {resources[0]
                          ? `${resources[0].branch} · ${resources[0].semester} · ${resources[0].academicYear}`
                          : 'Resources appear live from Cloud Firestore.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="text-xs font-semibold text-[var(--ev-forest)] hover:underline cursor-pointer"
                    >
                      Open full searchable library →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--ev-hairline)]">
                    {resources.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-medium text-sm text-[var(--ev-charcoal)]">{item.title}</div>
                          <div className="text-xs text-[var(--ev-muted)] mt-0.5">
                            {item.subjectCode} · {item.subjectName} · {item.category} · {item.fileSizeLabel}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-[var(--ev-forest)] self-start sm:self-center">
                          {item.fileType}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {showcaseTab === 'assistant' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ev-forest)]">
                      Sample Syllabus Queries
                    </div>
                    {demoPrompts.map((p, idx) => (
                      <button
                        key={p.q}
                        type="button"
                        onClick={() => setDemoPromptIdx(idx)}
                        className={`w-full text-left p-3.5 text-sm border transition-colors cursor-pointer ${
                          demoPromptIdx === idx
                            ? 'bg-[#151A17] text-[#F5F2EA] border-[#151A17]'
                            : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)]'
                        }`}
                      >
                        {p.q}
                      </button>
                    ))}
                  </div>
                  <div className="lg:col-span-8 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-4">
                    <div className="flex items-center justify-between text-xs text-[var(--ev-muted)] gap-2 flex-wrap">
                      <span className="font-semibold text-[var(--ev-forest)] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        {PROJECT_CONTEXT.productName} Study Assistant
                      </span>
                      <span className="font-mono">{activeDemoPrompt?.ref}</span>
                    </div>
                    <p className="text-sm sm:text-base text-[var(--ev-charcoal)] leading-relaxed">
                      {activeDemoPrompt?.a}
                    </p>
                  </div>
                </div>
              )}

              {showcaseTab === 'practice' && (
                <div className="max-w-2xl space-y-5">
                  {previewTest && previewQuestion ? (
                    <>
                      <div className="flex items-center justify-between text-xs text-[var(--ev-muted)]">
                        <span className="font-mono text-[var(--ev-forest)] font-semibold">
                          {previewTest.subjectCode} · QUESTION 1 OF {previewTest.questions.length}
                        </span>
                        <span className="tabular-nums">Topic: {previewQuestion.topic}</span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                        {previewQuestion.prompt}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {previewQuestion.options.map((option, idx) => (
                          <button
                            key={`${previewQuestion.id}-${option}`}
                            type="button"
                            onClick={() => setDemoAnswerIdx(idx)}
                            className={`p-3.5 text-left text-sm border transition-colors cursor-pointer ${
                              demoAnswerIdx === idx
                                ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                                : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)] hover:border-[var(--ev-hairline-strong)]'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}. {option}
                          </button>
                        ))}
                      </div>
                      {demoAnswerIdx !== null && (
                        <div className="text-xs text-[var(--ev-forest)] font-medium">
                          {demoAnswerIdx === previewQuestion.correctIndex ? 'Correct. ' : 'Review: '}
                          {previewQuestion.explanation}
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              )}

              {showcaseTab === 'progress' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="md:col-span-2 space-y-4">
                    <h3 className="font-display text-xl font-bold text-[var(--ev-charcoal)]">
                      Topic-Wise Mastery &amp; Cross-Device Sync
                    </h3>
                    <p className="text-sm text-[var(--ev-muted)]">
                      Practice attempts, bookmarks, and assignment completions sync directly to Cloud Firestore so
                      students pick up seamlessly on web or Android.
                    </p>
                    <div className="space-y-3 pt-2">
                      {topicProgress.length > 0 ? (
                        topicProgress.map((row) => (
                          <div key={row.topic} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{row.topic}</span>
                              <span className="font-mono tabular-nums">{row.pct}%</span>
                            </div>
                            <div className="h-2 bg-[var(--ev-surface)] overflow-hidden">
                              <div className="h-full bg-[var(--ev-forest)]" style={{ width: `${row.pct}%` }} />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-[var(--ev-muted)]">
                          Sign in to view your synced topic analytics across attempts.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="bg-[#151A17] text-[#F5F2EA] p-6 flex flex-col justify-between gap-4">
                    <div className="text-xs uppercase tracking-wider text-[#D4F35E] tabular-nums">
                      {testAttempts.length} Recorded Attempts
                    </div>
                    <p className="text-sm text-[#F5F2EA]/80">
                      Every score and bookmark belongs to your verified Firebase profile across sessions.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4F35E] hover:underline cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start a Practice Test</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. SHARED FIREBASE & NATIVE ANDROID ECOSYSTEM */}
      <section id="sync" className="py-20 lg:py-24 bg-[var(--ev-ivory)] border-b border-[var(--ev-hairline)]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ev-forest)]">
              04. Unified Cross-Platform Architecture
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ev-charcoal)] text-balance">
              One shared Firebase backend powering Web and native Android.
            </h2>
            <p className="text-sm sm:text-base text-[var(--ev-muted)] leading-relaxed">
              Built with Cloud Firestore real-time listeners, Firebase Authentication, and Firebase Storage,
              paired with a native Kotlin + Jetpack Compose Material 3 companion app in the repository.
            </p>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-3">
              <Database className="w-5 h-5 text-[var(--ev-forest)]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                Real-Time Firestore &amp; Storage
              </h3>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Faculty uploads, assignments, and urgent notices appear live without page reloads, with offline caching enabled.
              </p>
            </div>
            <div className="bg-[var(--ev-surface)] border border-[var(--ev-hairline)] p-6 space-y-3">
              <Smartphone className="w-5 h-5 text-[var(--ev-copper)]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[var(--ev-charcoal)]">
                Native Kotlin &amp; Compose App
              </h3>
              <p className="text-xs text-[var(--ev-muted)] leading-relaxed">
                Dedicated Android companion with Material 3 navigation, native PdfRenderer document viewer, and file uploads.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FOOTER */}
      <footer className="dark-surface bg-[#151A17] text-[#F5F2EA] py-16 lg:py-24">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-14 border-b border-[#F5F2EA]/14">
            <div className="lg:col-span-8 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4F35E]">
                Ready to enter
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance">
                Open your Student or Faculty workspace.
              </h2>
              <p className="text-sm sm:text-base text-[#F5F2EA]/75 max-w-xl">
                Sign in with your verified Google account to access department resources, Gemini tutoring,
                live lab compilers, and faculty uploads.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-6 py-3.5 text-sm font-semibold bg-[#D4F35E] text-[#151A17] hover:bg-[#e5fb91] transition-colors cursor-pointer ev-tactile-btn"
              >
                Sign in to EduVault
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-[#F5F2EA]/68">
            <div className="md:col-span-5 space-y-2">
              <div className="font-display text-lg font-bold text-[#F5F2EA]">
                {PROJECT_CONTEXT.productName} — {PROJECT_CONTEXT.subtitle}
              </div>
              <p>{PROJECT_CONTEXT.institution}</p>
              <p>
                Department of {PROJECT_CONTEXT.department} · {PROJECT_CONTEXT.cohort}
              </p>
            </div>
            <div className="md:col-span-4 space-y-1.5">
              <div className="text-[#F5F2EA] font-semibold">Academic Attribution</div>
              <div>
                Course: {PROJECT_CONTEXT.courseTitle} ({PROJECT_CONTEXT.courseCode})
              </div>
              <div>Academic Year: {PROJECT_CONTEXT.academicYear}</div>
              <div>Project Guide: {PROJECT_CONTEXT.guide}</div>
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <div className="text-[#F5F2EA] font-semibold">Platform Security</div>
              <div className="flex items-start gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#D4F35E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Firebase Authentication, server-enforced Firestore role rules, and Firebase Storage document storage.
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
