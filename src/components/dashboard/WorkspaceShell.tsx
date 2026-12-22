import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Bot,
  ChevronDown,
  ClipboardList,
  Code2,
  FileCode2,
  FileSpreadsheet,
  FolderKanban,
  HelpCircle,
  Home,
  LineChart,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useEduVault } from '../../context/EduVaultContext';
import { DashboardPage } from '../../types/eduvault';
import { ResourcePreviewModal } from './ResourcePreviewModal';
import { WorkspaceChatDrawer } from './WorkspaceChatDrawer';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface NavGroup {
  groupLabel: string;
  items: {
    id: DashboardPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const STUDENT_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Home',
    items: [{ id: 'overview', label: 'Overview', icon: Home }],
  },
  {
    groupLabel: 'Library',
    items: [
      { id: 'resources', label: 'Study Resources', icon: BookOpen },
      { id: 'papers', label: 'Previous Papers', icon: FileSpreadsheet },
      { id: 'labs', label: 'Lab Programs', icon: Code2 },
      { id: 'assignments', label: 'Assignments', icon: ClipboardList },
    ],
  },
  {
    groupLabel: 'Learning',
    items: [
      { id: 'assistant', label: 'AI Assistant', icon: Bot },
      { id: 'tests', label: 'Practice Tests', icon: FolderKanban },
      { id: 'progress', label: 'My Progress', icon: LineChart },
    ],
  },
  {
    groupLabel: 'Campus',
    items: [{ id: 'announcements', label: 'Announcements', icon: Megaphone }],
  },
];

const FACULTY_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Faculty',
    items: [
      { id: 'faculty', label: 'Faculty Console', icon: Shield },
      { id: 'faculty-labs', label: 'Lab Programs Editor', icon: FileCode2 },
    ],
  },
];

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Administration',
    items: [
      { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
    ],
  },
];

const UTILITY_ITEMS: {
  id: DashboardPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'help', label: 'Help', icon: HelpCircle },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_LABELS: Record<DashboardPage, string> = {
  overview: 'Student Overview',
  resources: 'Study Resources',
  papers: 'Previous Papers',
  labs: 'Laboratory Programs',
  assignments: 'Assignments',
  assistant: 'AI Study Assistant',
  tests: 'Practice Tests',
  progress: 'My Progress',
  announcements: 'Announcements',
  faculty: 'Faculty Console',
  'faculty-labs': 'Lab Programs Editor',
  admin: 'Admin Control Portal',
  help: 'Help & Guide',
  settings: 'Settings & Profile',
};

export const WorkspaceShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    appData,
    appDataError,
    clearAppDataError,
    auth,
    signOut,
    activePage,
    setActivePage,
    allResources,
    assignments,
    announcements,
    markAnnouncementRead,
    markAllAnnouncementsRead,
    setPreviewResource,
    markResourceAccessed,
    globalSearchQuery,
    setGlobalSearchQuery,
    chatDrawerOpen,
    setChatDrawerOpen,
    settings,
    resolvedTheme,
    updateSettings,
  } = useEduVault();
  const { projectContext: PROJECT_CONTEXT } = appData;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!searchOpen && !notifOpen && !accountOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setNotifOpen(false);
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [searchOpen, notifOpen, accountOpen]);

  const isAdminView = auth.actualRole === 'admin';
  const isFaculty = auth.actualRole === 'faculty';
  const isStudent = !isAdminView && !isFaculty;
  const homePage: DashboardPage = isAdminView ? 'admin' : isFaculty ? 'faculty' : 'overview';
  const navGroups = isAdminView
    ? ADMIN_NAV_GROUPS
    : isFaculty
      ? FACULTY_NAV_GROUPS
      : STUDENT_NAV_GROUPS;

  const unreadCount = useMemo(
    () => announcements.filter((a) => !a.isRead).length,
    [announcements],
  );

  const searchResults = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    if (!q) return { resources: [], assignments: [], announcements: [] };
    return {
      resources: allResources
        .filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.subjectCode.toLowerCase().includes(q) ||
            r.subjectName.toLowerCase().includes(q) ||
            r.category.toLowerCase().includes(q),
        )
        .slice(0, 5),
      assignments: assignments
        .filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.subjectCode.toLowerCase().includes(q) ||
            a.subjectName.toLowerCase().includes(q),
        )
        .slice(0, 3),
      announcements: announcements
        .filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.content.toLowerCase().includes(q) ||
            a.subjectCode.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [globalSearchQuery, allResources, assignments, announcements]);

  const hasSearchHits =
    searchResults.resources.length > 0 ||
    searchResults.assignments.length > 0 ||
    searchResults.announcements.length > 0;

  const navigateTo = (page: DashboardPage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
    setAccountOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  };

  const toggleTheme = () => {
    updateSettings({ themeMode: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  const mobileBottomItems: {
    id: DashboardPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = isAdminView
    ? [
        { id: 'admin', label: 'Admin', icon: ShieldCheck },
        { id: 'help', label: 'Help', icon: HelpCircle },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : isFaculty
      ? [
          { id: 'faculty', label: 'Console', icon: Shield },
          { id: 'faculty-labs', label: 'Lab Editor', icon: FileCode2 },
          { id: 'help', label: 'Help', icon: HelpCircle },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
      : [
          { id: 'overview', label: 'Home', icon: Home },
          { id: 'resources', label: 'Library', icon: BookOpen },
          { id: 'labs', label: 'Labs', icon: Code2 },
          { id: 'tests', label: 'Practice', icon: FolderKanban },
        ];

  return (
    <div className="min-h-screen bg-[var(--ev-ivory)] text-[var(--ev-charcoal)] flex">
      {/* Desktop Persistent Sidebar */}
      <aside
        aria-label="Workspace sidebar navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-[#151A17] text-[#F5F2EA] border-r border-[#F5F2EA]/10 sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#F5F2EA]/10 shrink-0">
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => navigateTo(homePage)}
              className="font-display text-lg font-bold tracking-tight text-[#F5F2EA] flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
            >
              <span className="inline-block w-2.5 h-2.5 bg-[#D4F35E]" aria-hidden="true" />
              <span>{PROJECT_CONTEXT.productName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo(homePage)}
              aria-label="EduVault Home"
              className="mx-auto w-8 h-8 bg-[#D4F35E] text-[#151A17] font-display font-bold text-sm flex items-center justify-center cursor-pointer"
            >
              EV
            </button>
          )}
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              className="w-8 h-8 inline-flex items-center justify-center text-[#F5F2EA]/65 hover:text-[#D4F35E] cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-full h-9 inline-flex items-center justify-center text-[#F5F2EA]/65 hover:text-[#D4F35E] cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {navGroups.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F5F2EA]/45">
                  {group.groupLabel}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => navigateTo(item.id)}
                      className={`w-full flex items-center ${
                        sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                      } py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#D4F35E] text-[#151A17] font-semibold'
                          : 'text-[#F5F2EA]/80 hover:bg-[#F5F2EA]/8 hover:text-[#F5F2EA]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-[#F5F2EA]/10 p-3 space-y-1 shrink-0">
          {UTILITY_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } py-2 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4F35E] text-[#151A17] font-semibold'
                    : 'text-[#F5F2EA]/72 hover:bg-[#F5F2EA]/8 hover:text-[#F5F2EA]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header
          ref={headerRef}
          className="sticky top-0 z-30 h-16 bg-[var(--ev-surface-elevated)]/95 border-b border-[var(--ev-hairline)] backdrop-blur-sm"
        >
          <div className="h-full max-w-[1360px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-4">
            {/* Mobile Brand + Desktop Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigateTo(homePage)}
                className="lg:hidden font-display text-base font-bold tracking-tight text-[var(--ev-charcoal)] flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span className="inline-block w-2 h-2 bg-[var(--ev-forest)]" aria-hidden="true" />
                <span>{PROJECT_CONTEXT.productName}</span>
              </button>
              <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--ev-muted)] min-w-0">
                <span className="font-semibold text-[var(--ev-forest)] uppercase tracking-wider">
                  {isAdminView ? 'Admin' : isFaculty ? 'Faculty' : 'Student'}
                </span>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-[var(--ev-charcoal)] truncate">
                  {PAGE_LABELS[activePage]}
                </span>
              </div>
            </div>

            {/* Global Search (Student & Faculty only; Admin searches inside Admin Portal) */}
            {!isAdminView && (
            <div className="relative flex-1 max-w-md hidden md:block">
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-[var(--ev-muted)] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={globalSearchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setGlobalSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Search subjects, notes, papers, labs..."
                  aria-label="Global academic search"
                  className="w-full pl-9 pr-3 py-2 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm text-[var(--ev-charcoal)] placeholder:text-[var(--ev-muted)] focus:border-[var(--ev-forest)] focus:outline-none"
                />
              </div>

              {searchOpen && globalSearchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] shadow-xl z-50 max-h-[420px] overflow-y-auto">
                  <div className="px-3.5 py-2 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex items-center justify-between text-xs text-[var(--ev-muted)]">
                    <span>Search results for “{globalSearchQuery}”</span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="hover:text-[var(--ev-charcoal)] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {!hasSearchHits ? (
                    <div className="p-5 text-sm text-[var(--ev-muted)]">
                      No matching resources, assignments, or notices found.
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--ev-hairline)]">
                      {searchResults.resources.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            markResourceAccessed(res.id);
                            setPreviewResource(res);
                            setSearchOpen(false);
                          }}
                          className="w-full text-left px-4 py-3 hover:bg-[var(--ev-surface)] transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-medium">{res.title}</div>
                          <div className="text-xs text-[var(--ev-muted)]">
                            {res.subjectCode} · {res.category} · {res.fileType}
                          </div>
                        </button>
                      ))}
                      {searchResults.assignments.map((asg) => (
                        <button
                          key={asg.id}
                          type="button"
                          onClick={() => navigateTo(isFaculty ? 'faculty' : 'assignments')}
                          className="w-full text-left px-4 py-3 hover:bg-[var(--ev-surface)] transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-medium">{asg.title}</div>
                          <div className="text-xs text-[var(--ev-forest)]">
                            Assignment · {asg.subjectCode} · Due {asg.dueDate}
                          </div>
                        </button>
                      ))}
                      {searchResults.announcements.map((ann) => (
                        <button
                          key={ann.id}
                          type="button"
                          onClick={() => navigateTo(isFaculty ? 'faculty' : 'announcements')}
                          className="w-full text-left px-4 py-3 hover:bg-[var(--ev-surface)] transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-medium">{ann.title}</div>
                          <div className="text-xs text-[var(--ev-copper)]">
                            Announcement · {ann.priority} · {ann.publishedAt}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* Right Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="workspace" />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
                className="w-10 h-10 inline-flex items-center justify-center border border-[var(--ev-hairline)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] transition-colors cursor-pointer"
              >
                {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {!isAdminView && (
                <button
                  type="button"
                  onClick={() => setChatDrawerOpen(!chatDrawerOpen)}
                  aria-expanded={chatDrawerOpen}
                  className={`h-10 px-3 inline-flex items-center gap-1.5 border text-xs font-semibold transition-colors cursor-pointer ev-tactile-btn ${
                    chatDrawerOpen
                      ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                      : 'border-[var(--ev-hairline)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)]'
                  }`}
                >
                  <Bot className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{isFaculty ? 'Copilot' : 'Ask Gemini'}</span>
                </button>
              )}

              {/* Notifications (Students only) */}
              {isStudent && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setAccountOpen(false);
                  }}
                  aria-label={`Notifications (${unreadCount} unread)`}
                  aria-expanded={notifOpen}
                  className="relative w-10 h-10 inline-flex items-center justify-center border border-[var(--ev-hairline)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#151A17] text-[#D4F35E] text-[10px] font-bold font-mono flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-full mt-2 w-80 bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] shadow-xl z-50">
                    <div className="px-4 py-3 bg-[var(--ev-surface)] border-b border-[var(--ev-hairline)] flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        Notices ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllAnnouncementsRead}
                          className="text-xs font-medium text-[var(--ev-forest)] hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-[var(--ev-hairline)] max-h-72 overflow-y-auto">
                      {announcements.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-[var(--ev-muted)]">
                          No announcements yet.
                        </div>
                      ) : (
                        announcements.slice(0, 4).map((ann) => (
                          <button
                            key={ann.id}
                            type="button"
                            onClick={() => {
                              markAnnouncementRead(ann.id);
                              navigateTo('announcements');
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-[var(--ev-surface)] transition-colors cursor-pointer ${
                              ann.isRead ? 'opacity-65' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] text-[var(--ev-muted)]">
                              <span className="font-semibold text-[var(--ev-copper)]">{ann.priority}</span>
                              <span className="tabular-nums">{ann.publishedAt}</span>
                            </div>
                            <div className="text-xs font-semibold mt-0.5 line-clamp-2">
                              {ann.title}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* Account Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-expanded={accountOpen}
                  className="h-10 px-2.5 sm:px-3 inline-flex items-center gap-2 border border-[var(--ev-hairline)] text-[var(--ev-charcoal)] hover:border-[var(--ev-forest)] text-xs font-medium transition-colors cursor-pointer"
                >
                  {auth.photoURL ? (
                    <img
                      src={auth.photoURL}
                      alt=""
                      className="w-6 h-6 object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {auth.displayName || 'Account'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border border-[var(--ev-hairline-strong)] shadow-xl z-50 py-1">
                    <div className="px-4 py-3 border-b border-[var(--ev-hairline)] space-y-0.5">
                      <div className="text-xs font-semibold truncate">
                        {auth.displayName || 'Workspace User'}
                      </div>
                      <div className="text-[11px] text-[var(--ev-muted)] truncate">{auth.email}</div>
                      <div className="text-[11px] font-semibold text-[var(--ev-forest)] capitalize pt-0.5">
                        {auth.actualRole} Account
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('help')}
                      className="w-full text-left px-4 py-2.5 text-xs font-medium hover:bg-[var(--ev-surface)] flex items-center gap-2 cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                      <span>Help &amp; Support</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('settings')}
                      className="w-full text-left px-4 py-2.5 text-xs font-medium hover:bg-[var(--ev-surface)] flex items-center gap-2 cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[var(--ev-forest)]" aria-hidden="true" />
                      <span>Settings &amp; Profile</span>
                    </button>
                    <div className="border-t border-[var(--ev-hairline)] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => void signOut()}
                        className="w-full text-left px-4 py-2.5 text-xs font-semibold text-[var(--ev-copper)] hover:bg-[var(--ev-surface)] flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Drawer Toggle */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden w-10 h-10 inline-flex items-center justify-center border border-[var(--ev-hairline)] text-[var(--ev-charcoal)] cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden bg-[var(--ev-surface-elevated)] text-[var(--ev-charcoal)] border-b border-[var(--ev-hairline-strong)] px-4 py-5 space-y-5 max-h-[80vh] overflow-y-auto shadow-xl">
              {!isAdminView && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--ev-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={globalSearchQuery}
                    onChange={(e) => setGlobalSearchQuery(e.target.value)}
                    placeholder="Search study resources..."
                    aria-label="Search study resources"
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--ev-surface)] border border-[var(--ev-hairline)] text-sm"
                  />
                </div>
                {globalSearchQuery.trim().length > 0 && (
                  <div className="border border-[var(--ev-hairline-strong)] bg-[var(--ev-surface)] max-h-56 overflow-y-auto divide-y divide-[var(--ev-hairline)]">
                    {!hasSearchHits ? (
                      <div className="p-3 text-xs text-[var(--ev-muted)]">
                        No matching resources, assignments, or notices found.
                      </div>
                    ) : (
                      <>
                        {searchResults.resources.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              markResourceAccessed(res.id);
                              setPreviewResource(res);
                              setMobileMenuOpen(false);
                            }}
                            className="w-full text-left px-3 py-2.5 hover:bg-[var(--ev-surface-elevated)] cursor-pointer"
                          >
                            <div className="text-xs font-medium truncate">{res.title}</div>
                            <div className="text-[11px] text-[var(--ev-muted)]">
                              {res.subjectCode} · {res.category}
                            </div>
                          </button>
                        ))}
                        {searchResults.assignments.map((asg) => (
                          <button
                            key={asg.id}
                            type="button"
                            onClick={() => navigateTo(isFaculty ? 'faculty' : 'assignments')}
                            className="w-full text-left px-3 py-2.5 hover:bg-[var(--ev-surface-elevated)] cursor-pointer"
                          >
                            <div className="text-xs font-medium truncate">{asg.title}</div>
                            <div className="text-[11px] text-[var(--ev-forest)]">
                              Assignment · Due {asg.dueDate}
                            </div>
                          </button>
                        ))}
                        {searchResults.announcements.map((ann) => (
                          <button
                            key={ann.id}
                            type="button"
                            onClick={() => navigateTo(isFaculty ? 'faculty' : 'announcements')}
                            className="w-full text-left px-3 py-2.5 hover:bg-[var(--ev-surface-elevated)] cursor-pointer"
                          >
                            <div className="text-xs font-medium truncate">{ann.title}</div>
                            <div className="text-[11px] text-[var(--ev-copper)]">
                              Notice · {ann.priority}
                            </div>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
              )}

              {navGroups.map((group) => (
                <div key={group.groupLabel} className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ev-muted)]">
                    {group.groupLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateTo(item.id)}
                          className={`flex items-center gap-2 px-3 py-3 text-xs font-medium text-left border cursor-pointer ${
                            active
                              ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                              : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--ev-hairline)]">
                {UTILITY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`flex items-center gap-2 px-3 py-3 text-xs font-medium border cursor-pointer ${
                        active
                          ? 'bg-[#151A17] text-[#D4F35E] border-[#151A17]'
                          : 'bg-[var(--ev-surface)] text-[var(--ev-charcoal)] border-[var(--ev-hairline)]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main
          className={`flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 pb-24 lg:pb-12 ${
            settings.compactLayout ? 'pt-5' : 'pt-7 lg:pt-9'
          }`}
        >
          {appDataError && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-3 p-4 border border-[var(--ev-copper)] bg-[var(--ev-copper)]/10 text-[var(--ev-charcoal)] text-xs"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[var(--ev-copper)] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{appDataError}</span>
              </div>
              <button
                type="button"
                onClick={clearAppDataError}
                className="shrink-0 font-semibold underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
          {children}
        </main>

        {/* Compact Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className={`lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#151A17] text-[#F5F2EA] border-t border-[#F5F2EA]/12 grid ${
            isAdminView ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-[#D4F35E]' : 'text-[#F5F2EA]/72'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <ResourcePreviewModal />
      {!isAdminView && <WorkspaceChatDrawer />}
    </div>
  );
};
