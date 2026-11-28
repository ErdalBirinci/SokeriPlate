import { useEffect, useMemo, useRef, useState } from 'react';
import { Dashboard } from '../components/app/Dashboard';
import { EntryModal } from '../components/app/EntryModal';
import { InsightsView } from '../components/app/InsightsView';
import { MealDetailModal } from '../components/app/MealDetailModal';
import { MealFormModal } from '../components/app/MealFormModal';
import { FourHourGuide } from '../components/app/FourHourGuide';
import { HistoryView } from '../components/app/HistoryView';
import { LockScreen } from '../components/app/LockScreen';
import { MealLibrary } from '../components/app/MealLibrary';
import { Onboarding } from '../components/app/Onboarding';
import { SettingsView } from '../components/app/SettingsView';
import { TagCoachModal } from '../components/app/TagCoachModal';
import { Icon, Logo, type IconName } from '../components/ui';
import { formatBytes, formatLongDate } from '../lib/format';
import { pendingLabels } from '../lib/insights';
import { fireDueReminders } from '../lib/reminders';
import { navigate, useLocation, useOnline, useSearchParams } from '../lib/router';
import { useApp } from '../state/app';
import { withBase } from '../lib/paths';

type TabKey = 'log' | 'history' | 'meals' | 'analytics' | 'settings';

const TABS: Array<{ key: TabKey; label: string; short: string; icon: IconName; path: string }> = [
  { key: 'log', label: 'Journal', short: 'Journal', icon: 'home', path: '/app/' },
  { key: 'history', label: 'History', short: 'History', icon: 'clock', path: '/app/?tab=history' },
  { key: 'meals', label: 'Meals', short: 'Meals', icon: 'book', path: '/app/?tab=meals' },
  { key: 'analytics', label: 'Analytics', short: 'Analytics', icon: 'chart', path: '/app/?tab=analytics' },
  { key: 'settings', label: 'Settings', short: 'Settings', icon: 'settings', path: '/app/?tab=settings' },
];

export function AppWorkspace() {
  const {
    ready,
    error,
    settings,
    meals,
    entries,
    storage,
    retry,
    locked,
    unlockApp,
    disableAppLock,
    lockEnabled,
    lockApp,
    autoLock,
    hideValues,
    setHideValues,
    loadDemo,
    updateSettings,
    captureAutoSnapshot,
  } = useApp();
  const location = useLocation();
  const params = useSearchParams(location);
  const online = useOnline();

  const [entryModal, setEntryModal] = useState<{ id?: string; mealId?: string } | null>(null);
  const [mealForm, setMealForm] = useState<{ id?: string } | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const handledAction = useRef(false);
  const handledEntry = useRef<string | null>(null);
  const handledDemo = useRef(false);

  const rawTab = params.get('tab');
  const tab: TabKey = TABS.some((item) => item.key === rawTab) ? (rawTab as TabKey) : 'log';
  const pending = useMemo(() => pendingLabels(entries), [entries]);

  useEffect(() => {
    if (!settings.onboarded) return;
    const action = params.get('action');
    if (action !== 'log') {
      handledAction.current = false;
      return;
    }
    if (handledAction.current) return;
    handledAction.current = true;
    setEntryModal({});
    navigate('/app/', { replace: true });
  }, [params, settings.onboarded]);

  useEffect(() => {
    if (!settings.onboarded) return;
    try {
      if (window.localStorage.getItem('sokeriplate-four-hour-guide')) return;
    } catch {
      return;
    }
    setGuideOpen(true);
    try {
      window.localStorage.setItem('sokeriplate-four-hour-guide', 'seen');
    } catch {
      /* private mode: show once per session */
    }
  }, [settings.onboarded]);

  // Closing the tab stops browser notifications, so the entry point from the
  // landing page can seed sample data and drop the visitor into the journal.
  useEffect(() => {
    if (!ready || params.get('demo') !== '1' || handledDemo.current) return;
    handledDemo.current = true;
    void (async () => {
      try {
        await loadDemo();
        if (!settings.onboarded) await updateSettings({ onboarded: true });
        navigate('/app/', { replace: true });
      } catch {
        navigate('/app/', { replace: true });
      }
    })();
  }, [ready, params, loadDemo, settings.onboarded, updateSettings]);

  // The 2h/4h check-ins are the whole point of the journal, so they ping while
  // the app is open instead of waiting for the user to remember. The opt-in is
  // a saved setting, so it survives a reload and re-arms this loop at once.
  useEffect(() => {
    if (!ready || !settings.onboarded || locked || !settings.reminders) return;
    const tick = () => {
      void fireDueReminders(entries, Date.now(), true).catch(() => undefined);
    };
    tick();
    const timer = window.setInterval(tick, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready, settings.onboarded, settings.reminders, locked, entries]);

  // One recovery point per day, so local-only data always has a way back.
  useEffect(() => {
    if (!ready || !settings.onboarded || locked) return;
    void captureAutoSnapshot().catch(() => undefined);
  }, [ready, settings.onboarded, locked, captureAutoSnapshot]);

  // Calendar reminders land here with the entry id, so the user goes straight
  // to the right label sheet instead of hunting through the day list.
  useEffect(() => {
    if (!settings.onboarded) return;
    const id = params.get('entry');
    if (!id) {
      handledEntry.current = null;
      return;
    }
    if (handledEntry.current === id) return;
    if (!entries.some((entry) => entry.id === id)) return;
    handledEntry.current = id;
    setEntryModal({ id });
    const next = new URLSearchParams(params);
    next.delete('entry');
    const query = next.toString();
    navigate(`/app/${query ? `?${query}` : ''}`, { replace: true });
  }, [params, entries, settings.onboarded]);

  useEffect(() => {
    if (!lockEnabled || !autoLock || locked) return;
    let lastActivity = Date.now();
    const markActive = () => {
      lastActivity = Date.now();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') lockApp();
    };
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity >= 10 * 60_000) lockApp();
    }, 30_000);
    document.addEventListener('pointerdown', markActive, { passive: true });
    document.addEventListener('keydown', markActive);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('pointerdown', markActive);
      document.removeEventListener('keydown', markActive);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [autoLock, lockEnabled, locked, lockApp]);

  if (!ready) {
    return (
      <div className="boot">
        <div className="boot-inner">
          <Logo />
          <span className="boot-spinner" />
          <p>Opening your local memory…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="boot">
        <div className="boot-card">
          <Logo />
          <h1>Local database could not be opened</h1>
          <p>{error}</p>
          <p className="boot-hint">
            You may be in a private tab or a restricted storage mode. Try again in a normal window.
          </p>
          <div className="boot-actions">
            <button type="button" className="btn btn-primary" onClick={retry}>
              Try again
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => navigate('/')}>
              Back to landing page
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (locked) {
    return <LockScreen onUnlock={unlockApp} onReset={disableAppLock} />;
  }

  if (!settings.onboarded) {
    return <Onboarding />;
  }

  const quotaPercent = storage.quota
    ? Math.max(2, Math.min(100, (storage.usage / storage.quota) * 100))
    : 2;

  const openLog = (mealId?: string) => setEntryModal({ mealId });
  const openEntry = (id: string) => setEntryModal({ id });
  const openMeal = (id: string) => setDetailId(id);
  const openMealForm = (id?: string) => setMealForm(id ? { id } : {});

  const title = TABS.find((item) => item.key === tab)?.label ?? 'Journal';

  return (
    <div className={`app${hideValues ? ' hide-values' : ''}`}>
      <aside className="app-sidebar">
        <div className="app-brand">
          <Logo />
        </div>

        <nav className="app-nav" aria-label="App menu">
          {TABS.map((item) => (
            <a
              key={item.key}
              href={withBase(item.path)}
              className={`app-nav-item${tab === item.key ? ' is-active' : ''}`}
              aria-current={tab === item.key ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                navigate(item.path);
              }}
            >
              <Icon name={item.icon} size={17} />
              {item.label}
              {item.key === 'log' && pending.length > 0 && (
                <span className="nav-badge">{pending.length}</span>
              )}
            </a>
          ))}
        </nav>

        <div className="sidebar-quote">
          <span className="sidebar-quote-mark">“</span>
          Same meal, same you. Memory just reminds you.
        </div>

        <div className="sidebar-foot">
          <div className="storage-card">
            <div className="storage-card-head">
              <span className="sidebar-label">Local vault</span>
              <span className="storage-live" />
            </div>
            <b>{formatBytes(storage.usage)}</b>
            <div className="storage-bar">
              <span style={{ width: `${quotaPercent}%` }} />
            </div>
            <small>This browser · no account</small>
          </div>
          <button type="button" className="sidebar-link" onClick={() => navigate('/')}>
            <Icon name="arrow" size={14} />
            Landing page
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-left">
            <span className="topbar-title">{title}</span>
            <span className="topbar-sub">{formatLongDate(new Date())}</span>
          </div>
          <div className="topbar-actions">
            <span className={`offline-pill${online ? '' : ' is-offline'}`}>
              <Icon name={online ? 'shield' : 'offline'} size={13} />
              {online ? 'Data is local' : 'Offline · local'}
            </span>
            <button
              type="button"
              className={`btn btn-quiet btn-sm privacy-toggle${hideValues ? ' is-active' : ''}`}
              aria-pressed={hideValues}
              onClick={() => setHideValues(!hideValues)}
              title={hideValues ? 'Show labels' : 'Hide labels while browsing'}
            >
              <Icon name={hideValues ? 'eyeOff' : 'eye'} size={14} />
              <span>{hideValues ? 'Labels hidden' : 'Hide labels'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              aria-label="Log a meal"
              onClick={() => openLog()}
            >
              <Icon name="plus" size={15} />
              <span>Log a meal</span>
            </button>
          </div>
        </header>

        <main className="app-content">
          {tab === 'log' && (
            <Dashboard
              onLog={openLog}
              onOpenEntry={openEntry}
              onOpenMeal={openMeal}
              onAddMeal={() => openMealForm()}
              onOpenCoach={() => setCoachOpen(true)}
            />
          )}
          {tab === 'meals' && (
            <MealLibrary onOpenMeal={openMeal} onAddMeal={() => openMealForm()} onLog={openLog} />
          )}
          {tab === 'history' && <HistoryView onOpenEntry={openEntry} onLog={() => openLog()} />}
          {tab === 'analytics' && <InsightsView onOpenMeal={openMeal} onLog={() => openLog()} />}
          {tab === 'settings' && <SettingsView />}
        </main>

        <nav className="app-mobile-nav" aria-label="Mobile menu">
          {TABS.map((item) => (
            <a
              key={item.key}
              href={withBase(item.path)}
              className={`mobile-nav-item${tab === item.key ? ' is-active' : ''}`}
              aria-current={tab === item.key ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                navigate(item.path);
              }}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.short}</span>
            </a>
          ))}
        </nav>
      </div>

      <TagCoachModal open={coachOpen} onClose={() => setCoachOpen(false)} />
      <FourHourGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
      <EntryModal
        open={entryModal !== null}
        entryId={entryModal?.id}
        presetMealId={entryModal?.mealId}
        onClose={() => setEntryModal(null)}
        onOpenEntry={(id) => setEntryModal({ id })}
        onCreateMeal={() => {
          setEntryModal(null);
          openMealForm();
        }}
      />
      <MealFormModal open={mealForm !== null} mealId={mealForm?.id} onClose={() => setMealForm(null)} />
      <MealDetailModal
        open={detailId !== null}
        mealId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(id) => {
          setDetailId(null);
          openMealForm(id);
        }}
        onLog={(id) => {
          setDetailId(null);
          openLog(id);
        }}
      />
    </div>
  );
}
