import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { UserProfileDto } from '@daynex/contracts';
import { Badge, Button, Card } from '@daynex/ui';
import { NAV_ITEMS } from './nav-items';

export interface DarkShadowShellProps {
  user: UserProfileDto;
  onLogout: () => void;
  pendingApprovalsCount?: number;
  unreadNotificationsCount?: number;
  apiHealthy?: boolean;
  contextualContent?: React.ReactNode;
  children: React.ReactNode;
}

export const DarkShadowShell: React.FC<DarkShadowShellProps> = ({
  user,
  onLogout,
  pendingApprovalsCount = 0,
  unreadNotificationsCount = 0,
  apiHealthy = true,
  contextualContent,
  children,
}) => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeItem =
    NAV_ITEMS.find((item) =>
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname.startsWith(item.path),
    ) ?? NAV_ITEMS[0]!;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredNavItems = searchQuery.trim()
    ? NAV_ITEMS.filter(
        (item) =>
          item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.description.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : NAV_ITEMS;

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: 'var(--dnx-bg-canvas)',
        color: 'var(--dnx-text-primary)',
      }}
    >
      {/* Mobile backdrop */}
      {mobileOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            zIndex: 30,
          }}
        />
      ) : null}

      {/* Left Launcher / Sidebar */}
      <aside
        aria-label="DAYNEX Application Launcher"
        style={{
          width: collapsed ? '72px' : '256px',
          flexShrink: 0,
          backgroundColor: 'var(--dnx-bg-surface)',
          borderRight: '1px solid var(--dnx-border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          transition: 'width var(--dnx-transition-fast)',
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 40,
        }}
        className={mobileOpen ? 'dnx-launcher-mobile-open' : undefined}
      >
        <div
          style={{
            height: '58px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            padding: collapsed ? '0 12px' : '0 16px',
            borderBottom: '1px solid var(--dnx-border-subtle)',
          }}
        >
          {!collapsed ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  width: '10px',
                  height: '10px',
                  borderRadius: '2px',
                  backgroundColor: 'var(--dnx-accent)',
                  display: 'inline-block',
                }}
              />
              <span style={{ fontWeight: 700, letterSpacing: '0.08em', fontSize: '0.95rem' }}>
                DAYNEX
              </span>
            </div>
          ) : (
            <span
              title="DAYNEX"
              style={{
                fontWeight: 800,
                color: 'var(--dnx-accent)',
                fontSize: '1rem',
              }}
            >
              D
            </span>
          )}

          <button
            type="button"
            aria-label={collapsed ? 'Expand launcher' : 'Collapse launcher'}
            onClick={() => setCollapsed((c) => !c)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--dnx-text-secondary)',
              cursor: 'pointer',
              padding: '4px',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav
          aria-label="Primary modules"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px 8px',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
          }}
        >
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const badgeCount =
              item.id === 'notifications'
                ? unreadNotificationsCount
                : item.id === 'drive' || item.id === 'discovery'
                  ? pendingApprovalsCount
                  : 0;

            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                title={item.label}
                aria-label={item.label}
                onClick={() => setMobileOpen(false)}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: collapsed ? 'center' : 'space-between',
                  gap: '10px',
                  padding: collapsed ? '10px 8px' : '9px 12px',
                  borderRadius: 'var(--dnx-radius-sm)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? 'var(--dnx-text-primary)' : 'var(--dnx-text-secondary)',
                  backgroundColor: isActive ? 'var(--dnx-accent-muted)' : 'transparent',
                  borderLeft: isActive
                    ? '3px solid var(--dnx-accent)'
                    : '3px solid transparent',
                  transition: 'all var(--dnx-transition-fast)',
                })}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <Icon size={17} style={{ flexShrink: 0 }} />
                  {!collapsed ? (
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.label}
                    </span>
                  ) : null}
                </span>

                {!collapsed && badgeCount > 0 ? (
                  <Badge tone="accent">{badgeCount}</Badge>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Connection & User Footer */}
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid var(--dnx-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            gap: '8px',
          }}
        >
          {!collapsed ? (
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--dnx-text-muted)' }}>
                API: {apiHealthy ? 'Connected' : 'Degraded'}
              </div>
            </div>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Sign out"
            title="Sign out"
            onClick={onLogout}
          >
            <LogOut size={15} />
          </Button>
        </div>
      </aside>

      {/* Main Column */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Bar */}
        <header
          style={{
            height: '58px',
            backgroundColor: 'var(--dnx-bg-glass)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid var(--dnx-border-subtle)',
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            position: 'sticky',
            top: 0,
            zIndex: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <button
              type="button"
              aria-label="Toggle mobile navigation"
              onClick={() => setMobileOpen((o) => !o)}
              className="dnx-mobile-menu-btn"
              style={{
                background: 'transparent',
                border: '1px solid var(--dnx-border-subtle)',
                borderRadius: '6px',
                color: 'var(--dnx-text-primary)',
                padding: '6px',
                cursor: 'pointer',
                display: 'none',
              }}
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
            <nav aria-label="Breadcrumb" style={{ fontSize: '0.82rem', color: 'var(--dnx-text-secondary)' }}>
              <span>DAYNEX</span>
              <span style={{ margin: '0 6px', color: 'var(--dnx-text-muted)' }}>/</span>
              <span style={{ color: 'var(--dnx-text-primary)', fontWeight: 600 }}>
                {activeItem.label}
              </span>
            </nav>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--dnx-text-muted)',
                }}
              />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search modules and resources"
                placeholder="Filter modules (Ctrl+K)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  padding: '6px 10px 6px 30px',
                  width: '210px',
                  fontSize: '0.8rem',
                  borderRadius: 'var(--dnx-radius-sm)',
                  border: '1px solid var(--dnx-border-subtle)',
                  backgroundColor: 'var(--dnx-bg-canvas)',
                  color: 'var(--dnx-text-primary)',
                }}
              />
            </div>

            <NavLink to="/planner" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="sm">
                <Plus size={14} />
                Plan Day
              </Button>
            </NavLink>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={rightPanelOpen ? 'Hide contextual panel' : 'Show contextual panel'}
              onClick={() => setRightPanelOpen((v) => !v)}
            >
              {rightPanelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
            </Button>
          </div>
        </header>

        {/* Body + Right Contextual Panel */}
        <div style={{ flex: 1, display: 'flex', minWidth: 0 }}>
          <main
            style={{
              flex: 1,
              padding: '24px',
              minWidth: 0,
              maxWidth: '1280px',
            }}
          >
            {children}
          </main>

          {rightPanelOpen ? (
            <aside
              aria-label="Contextual panel"
              style={{
                width: '300px',
                flexShrink: 0,
                borderLeft: '1px solid var(--dnx-border-subtle)',
                backgroundColor: 'var(--dnx-bg-surface)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {contextualContent ?? (
                <>
                  <div>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        color: 'var(--dnx-accent)',
                      }}
                    >
                      CONTEXT
                    </span>
                    <h2 style={{ margin: '6px 0 4px', fontSize: '0.95rem' }}>
                      {activeItem.label}
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--dnx-text-secondary)' }}>
                      {activeItem.description}
                    </p>
                  </div>
                  <Card padding="14px">
                    <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)' }}>
                      Daily Capacity:{' '}
                      <strong style={{ color: 'var(--dnx-text-primary)' }}>
                        {user.preferences?.dailyStudyMinutes ?? 180} min
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--dnx-text-secondary)', marginTop: '6px' }}>
                      Track Balance:{' '}
                      <strong style={{ color: 'var(--dnx-text-primary)' }}>
                        {user.preferences?.trackBalance?.programmingPercent ?? 50}% Prog /{' '}
                        {user.preferences?.trackBalance?.institutePercent ?? 50}% Inst
                      </strong>
                    </div>
                  </Card>
                </>
              )}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
};
