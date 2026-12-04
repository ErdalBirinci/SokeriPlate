import { useEffect, useMemo, useRef, useState } from 'react';
import {
  diffBackup,
  downloadBackup,
  downloadEncryptedBackup,
  getLastBackupAt,
  lastBackupAgeDays,
  parseBackup,
  saveBackupToFolder,
} from '../../lib/backup';
import {
  countLabel,
  formatBytes,
  formatGlucose,
  fromMgdl,
  glucoseUnitLabel,
  num,
  toMgdl,
} from '../../lib/format';
import { decryptBackupText, isEncryptedBackupText } from '../../lib/crypto';
import { ClinicalReport } from './ClinicalReport';
import { CgmImportWizard } from './CgmImportWizard';
import { isStandalone, onInstallAvailable, promptInstall } from '../../lib/pwa';
import { requestPersistence } from '../../lib/db';
import type { BackupPayload, GlucoseUnit, ImportMode } from '../../lib/types';
import { useApp } from '../../state/app';
import type { SnapshotSummary } from '../../lib/db';
import {
  reminderPermission,
  requestReminderPermission,
  type ReminderPermission,
} from '../../lib/reminders';
import { Icon, Logo, Modal, Segmented, toast, useConfirm } from '../ui';

// Major and minor of the release this build came from, inlined from package.json
// so the about block cannot lag behind the version the hub shows on the card.
const APP_VERSION = __APP_VERSION__.split('.').slice(0, 2).join('.');

export function SettingsView() {
  const {
    settings,
    meals,
    entries,
    storage,
    updateSettings,
    loadDemo,
    clearData,
    importBackup,
    safetySnapshot,
    restoreSafetySnapshot,
    snapshots,
    restoreSnapshot,
    reloadStorage,
    lockEnabled,
    autoLock,
    setAutoLock,
    hideValues,
    setHideValues,
    lockApp,
    enableAppLock,
    disableAppLock,
  } = useApp();
  const { confirm, dialog } = useConfirm();
  const fileInput = useRef<HTMLInputElement>(null);
  const cgmInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(settings.name);
  const [unit, setUnit] = useState<GlucoseUnit>(settings.unit);
  const [low, setLow] = useState(
    settings.unit === 'mmol' ? fromMgdl(settings.targetLow, 'mmol').toFixed(1) : String(settings.targetLow),
  );
  const [high, setHigh] = useState(
    settings.unit === 'mmol' ? fromMgdl(settings.targetHigh, 'mmol').toFixed(1) : String(settings.targetHigh),
  );
  const [installable, setInstallable] = useState(false);
  const [permission, setPermission] = useState<ReminderPermission>(() => reminderPermission());
  const [backupPassword, setBackupPassword] = useState('');
  const [exportingBackup, setExportingBackup] = useState(false);
  const [savingFolder, setSavingFolder] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [encryptedFile, setEncryptedFile] = useState<string | null>(null);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [applyingImport, setApplyingImport] = useState<ImportMode | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [cgmFile, setCgmFile] = useState<{ name: string; text: string } | null>(null);
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [lockPass, setLockPass] = useState('');
  const [lockConfirm, setLockConfirm] = useState('');
  const [lockError, setLockError] = useState('');
  const [lockBusy, setLockBusy] = useState(false);
  const remindersOn = settings.reminders === true;

  useEffect(() => {
    setName(settings.name);
    setUnit(settings.unit);
    setLow(
      settings.unit === 'mmol'
        ? fromMgdl(settings.targetLow, 'mmol').toFixed(1)
        : String(settings.targetLow),
    );
    setHigh(
      settings.unit === 'mmol'
        ? fromMgdl(settings.targetHigh, 'mmol').toFixed(1)
        : String(settings.targetHigh),
    );
  }, [settings]);

  useEffect(() => onInstallAvailable(setInstallable), []);
  useEffect(() => setLastBackup(getLastBackupAt()), []);

  const changeUnit = (next: GlucoseUnit) => {
    if (next === unit) return;
    const lowMg = toMgdl(num(low, fromMgdl(settings.targetLow, unit)), unit);
    const highMg = toMgdl(num(high, fromMgdl(settings.targetHigh, unit)), unit);
    setUnit(next);
    setLow(next === 'mmol' ? fromMgdl(lowMg, 'mmol').toFixed(1) : String(Math.round(lowMg)));
    setHigh(next === 'mmol' ? fromMgdl(highMg, 'mmol').toFixed(1) : String(Math.round(highMg)));
  };

  const saveProfile = async () => {
    const lowMg = Math.round(toMgdl(num(low, fromMgdl(settings.targetLow, unit)), unit));
    const highMg = Math.round(toMgdl(num(high, fromMgdl(settings.targetHigh, unit)), unit));
    if (lowMg < 40 || highMg > 400 || lowMg >= highMg - 5) {
      toast('Check the target range.', 'error');
      return;
    }
    try {
      await updateSettings({
        name: name.trim().slice(0, 60),
        unit,
        targetLow: lowMg,
        targetHigh: highMg,
      });
      toast('Preferences saved.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Preferences could not be saved.', 'error');
    }
  };

  const exportBackup = () => {
    downloadBackup(meals, entries, settings);
    setLastBackup(getLastBackupAt());
    toast('JSON backup downloaded.');
  };

  const exportEncrypted = async () => {
    if (backupPassword.length < 8) {
      toast('The password must be at least 8 characters.', 'error');
      return;
    }
    setExportingBackup(true);
    try {
      await downloadEncryptedBackup(meals, entries, settings, backupPassword);
      setBackupPassword('');
      setLastBackup(getLastBackupAt());
      toast('Encrypted backup downloaded. Do not lose the password; it cannot be recovered.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The backup could not be created.', 'error');
    } finally {
      setExportingBackup(false);
    }
  };

  const exportToFolder = async () => {
    setSavingFolder(true);
    try {
      const result = await saveBackupToFolder(meals, entries, settings);
      setLastBackup(getLastBackupAt());
      if (result === 'saved') toast('Backup saved to the folder you chose.');
      else if (result === 'downloaded') toast('Folder access is unavailable; JSON backup downloaded instead.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The backup could not be saved.', 'error');
    } finally {
      setSavingFolder(false);
    }
  };

  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      if (isEncryptedBackupText(text)) {
        setUnlockPassword('');
        setEncryptedFile(text);
        return;
      }
      setPendingImport(parseBackup(text));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The backup could not be read.', 'error');
    }
  };

  const closeEncrypted = () => {
    setEncryptedFile(null);
    setUnlockPassword('');
  };

  const unlockBackup = async () => {
    if (!encryptedFile) return;
    setUnlocking(true);
    try {
      const plain = await decryptBackupText(encryptedFile, unlockPassword);
      setPendingImport(parseBackup(plain));
      closeEncrypted();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The backup could not be unlocked.', 'error');
    } finally {
      setUnlocking(false);
    }
  };

  const undoPrevious = () => {
    void restoreSafetySnapshot()
      .then(() => toast('Previous data restored.'))
      .catch((err: unknown) =>
        toast(err instanceof Error ? err.message : 'The previous data could not be restored.', 'error'),
      );
  };

  const applyImport = async (mode: ImportMode) => {
    if (!pendingImport || applyingImport) return;
    setApplyingImport(mode);
    try {
      await importBackup(pendingImport, mode);
      setPendingImport(null);
      toast(mode === 'merge' ? 'Backup merged with your current memory.' : 'Backup restored.', 'ok', {
        label: 'Undo',
        onClick: undoPrevious,
      });
    } catch (err) {
      // Keep the preview open so the user can retry without picking the file again.
      toast(err instanceof Error ? err.message : 'The backup could not be applied.', 'error');
    } finally {
      setApplyingImport(null);
    }
  };

  const openCgmFile = async (file: File) => {
    try {
      setCgmFile({ name: file.name, text: await file.text() });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The CGM file could not be read.', 'error');
    }
  };

  const handleDemo = async () => {
    const ok = await confirm({
      title: 'Add sample data?',
      text: '9 sample meals and past logs will be added alongside your current records. You can delete them anytime.',
      confirmLabel: 'Add samples',
      danger: false,
    });
    if (!ok) return;
    try {
      await loadDemo();
      toast('Sample memory added.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Sample data could not be added.', 'error');
    }
  };

  const handleClear = async () => {
    const ok = await confirm({
      title: 'Delete all records?',
      text: `${countLabel(meals.length, 'meal')} and ${countLabel(entries.length, 'meal log')} will be deleted from this device. Download an encrypted backup first if you may want them later.`,
      confirmLabel: 'Delete everything',
    });
    if (!ok) return;
    try {
      await clearData();
      toast('All records deleted.', 'ok', { label: 'Undo', onClick: undoPrevious });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Records could not be deleted.', 'error');
    }
  };

  const handlePersist = async () => {
    try {
      const ok = await requestPersistence();
      await reloadStorage();
      toast(ok ? 'Persistent storage enabled.' : 'The browser did not allow persistent storage.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Storage protection could not be requested.', 'error');
    }
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    toast(accepted ? 'Installation started.' : 'Installation cancelled.');
  };

  const quotaPercent = storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : 0;
  const backupAge = lastBackupAgeDays();
  const backupFresh = backupAge !== null && backupAge <= 7;
  const backupDiff = useMemo(
    () => (pendingImport ? diffBackup(pendingImport, meals, entries) : null),
    [pendingImport, meals, entries],
  );

  const handleEnableLock = async () => {
    const passcode = lockPass.trim();
    if (passcode.length < 4) {
      setLockError('Use at least 4 characters.');
      return;
    }
    if (passcode !== lockConfirm.trim()) {
      setLockError('The passcodes do not match.');
      return;
    }
    setLockBusy(true);
    setLockError('');
    try {
      await enableAppLock(passcode);
      setLockPass('');
      setLockConfirm('');
      toast('App lock enabled. You will be asked after a reload or when you lock the app.');
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'The app lock could not be enabled.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleDisableLock = async () => {
    const ok = await confirm({
      title: 'Turn off the app lock?',
      text: 'The journal will open without a passcode on this browser. Encrypted backups are still separate.',
      confirmLabel: 'Turn off lock',
    });
    if (!ok) return;
    disableAppLock();
    toast('App lock disabled.');
  };

  const toggleReminders = async (next: boolean) => {
    try {
      if (!next) {
        await updateSettings({ reminders: false });
        return;
      }
      const result = await requestReminderPermission();
      setPermission(result);
      if (result === 'granted') {
        await updateSettings({ reminders: true });
        toast('Check-in reminders are on for this browser.');
        return;
      }
      await updateSettings({ reminders: false });
      if (result === 'denied') toast('Notifications are blocked. Calendar reminders still work.', 'error');
      else if (result === 'unsupported') toast('This browser cannot show local notifications.', 'error');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The reminder preference could not be saved.', 'error');
    }
  };

  const handleRestorePoint = async (item: SnapshotSummary) => {
    const ok = await confirm({
      title: 'Restore this recovery point?',
      text: 'Meals, logs and settings will be replaced with the snapshot. Export a backup first if you need the current state.',
      confirmLabel: 'Restore',
    });
    if (!ok) return;
    try {
      await restoreSnapshot(item.id);
      toast('Recovery point restored.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The recovery point could not be restored.', 'error');
    }
  };

  const handleRestoreSnapshot = async () => {
    const ok = await confirm({
      title: 'Restore the last recovery snapshot?',
      text: 'The current meals, logs and settings will be replaced by the snapshot taken before the last restore, CGM import or delete. Export a backup first if you need this state.',
      confirmLabel: 'Restore snapshot',
    });
    if (!ok) return;
    try {
      await restoreSafetySnapshot();
      toast('Recovery snapshot restored.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The snapshot could not be restored.', 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="page-eyebrow">Local vault</span>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Targets, backups and device data. All in this browser.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="settings-card">
          <h2>Profile and target range</h2>
          <p>Labels are interpreted against this range. Changes only affect future analytics.</p>
          <div className="field">
            <label className="field-label" htmlFor="settings-name">
              Name <span className="optional">(optional)</span>
            </label>
            <input
              id="settings-name"
              className="input"
              value={name}
              maxLength={40}
              placeholder="e.g. Alex"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="field">
            <span className="field-label">Measurement unit</span>
            <Segmented
              ariaLabel="Measurement unit"
              value={unit}
              onChange={changeUnit}
              options={[
                { value: 'mgdl', label: 'mg/dL' },
                { value: 'mmol', label: 'mmol/L' },
              ]}
            />
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="field-label" htmlFor="settings-low">
                Lower limit
              </label>
              <div className="input-with-unit">
                <input
                  id="settings-low"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={low}
                  onChange={(event) => setLow(event.target.value)}
                />
                <span>{glucoseUnitLabel(unit)}</span>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="settings-high">
                Upper limit
              </label>
              <div className="input-with-unit">
                <input
                  id="settings-high"
                  type="number"
                  className="input"
                  inputMode="decimal"
                  step={unit === 'mmol' ? 0.1 : 1}
                  value={high}
                  onChange={(event) => setHigh(event.target.value)}
                />
                <span>{glucoseUnitLabel(unit)}</span>
              </div>
            </div>
          </div>
          <p className="field-hint settings-hint">
            Current: {formatGlucose(settings.targetLow, settings.unit)}–
            {formatGlucose(settings.targetHigh, settings.unit)} {glucoseUnitLabel(settings.unit)}
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={saveProfile}>
              Save preferences
            </button>
          </div>
        </section>

        <section className="settings-card">
          <h2>Backup · encrypted recommended</h2>
          <p>
            Your data stays on the device. An encrypted backup protects the file with a password; plain JSON is for
            moving between your own browsers.
          </p>
          <div className="data-summary">
            <div className="data-row">
              <span>Meals</span>
              <b>{meals.length}</b>
            </div>
            <div className="data-row">
              <span>Meal logs</span>
              <b>{entries.length}</b>
            </div>
            <div className="data-row">
              <span>Labelled logs</span>
              <b>{entries.filter((entry) => entry.cgm2h || entry.cgm4h).length}</b>
            </div>
          </div>
          <div className={`backup-health${backupFresh ? ' is-fresh' : ' is-stale'}`}>
            <Icon name={backupFresh ? 'shield' : 'alert'} size={15} />
            <span>
              {lastBackup
                ? backupFresh
                  ? `Last backup ${backupAge === 0 ? 'today' : `${backupAge} day${backupAge === 1 ? '' : 's'} ago`}.`
                  : `Last backup ${backupAge} days ago. Make a fresh one.`
                : 'No backup yet. This browser is still the only copy.'}
            </span>
          </div>
          <div className="field settings-password">
            <label className="field-label" htmlFor="backup-password">
              Encrypted backup password
            </label>
            <input
              id="backup-password"
              type="password"
              className="input"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={backupPassword}
              onChange={(event) => setBackupPassword(event.target.value)}
            />
            <p className="field-hint">The password is not stored on the device. If you lose it, the file cannot be opened.</p>
          </div>
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void exportEncrypted()}
              disabled={backupPassword.length < 8 || exportingBackup}
            >
              <Icon name="shield" size={15} />
              {exportingBackup ? 'Preparing…' : 'Download encrypted'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportBackup}>
              <Icon name="download" size={15} />
              Download plain JSON
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => void exportToFolder()}
              disabled={savingFolder}
            >
              <Icon name="device" size={15} />
              {savingFolder ? 'Choosing folder…' : 'Save to a folder'}
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => fileInput.current?.click()}
            >
              <Icon name="upload" size={15} />
              Restore from backup
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importFile(file);
                event.target.value = '';
              }}
            />
          </div>
          <p className="settings-footnote">
            <Icon name="shield" size={13} />
            The backup file never leaves your device; the upload happens entirely in your browser.
          </p>
        </section>

        <section className="settings-card">
          <h2>Privacy · app lock</h2>
          <p>
            Hide the journal when you share this browser. This is a screen lock; it does not encrypt the IndexedDB
            record. Keep encrypted backups for real protection.
          </p>
          {lockEnabled ? (
            <>
              <div className="backup-health is-fresh">
                <Icon name="shield" size={15} />
                <span>App lock is on. A reload asks for the passcode.</span>
              </div>
              <div className="settings-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={lockApp}>
                  <Icon name="shield" size={15} />
                  Lock now
                </button>
                <button type="button" className="btn btn-quiet btn-sm danger-text" onClick={() => void handleDisableLock()}>
                  Turn off lock
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="app-lock-pass">
                    New passcode
                  </label>
                  <input
                    id="app-lock-pass"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    placeholder="4+ characters"
                    value={lockPass}
                    onChange={(event) => setLockPass(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="app-lock-confirm">
                    Repeat passcode
                  </label>
                  <input
                    id="app-lock-confirm"
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={lockConfirm}
                    onChange={(event) => setLockConfirm(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void handleEnableLock();
                    }}
                  />
                </div>
              </div>
              {lockError && <p className="form-error" role="alert">{lockError}</p>}
              <div className="settings-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void handleEnableLock()}
                  disabled={lockBusy || !lockPass || !lockConfirm}
                >
                  <Icon name="shield" size={15} />
                  {lockBusy ? 'Enabling…' : 'Enable app lock'}
                </button>
              </div>
            </>
          )}

          {lockEnabled && (
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={autoLock}
                onChange={(event) => setAutoLock(event.target.checked)}
              />
              <span>
                <b>Auto-lock this screen</b>
                Lock when the tab is hidden or after 10 minutes without activity. This is a privacy screen, not
                encryption.
              </span>
            </label>
          )}
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={hideValues}
              onChange={(event) => setHideValues(event.target.checked)}
            />
            <span>
              <b>Hide labels while browsing</b>
              Blur 2/4-hour labels and readings in Journal and History until you open a log. It does not protect an
              exported file.
            </span>
          </label>
        </section>

        <section className="settings-card">
          <h2>Check-in reminders</h2>
          <p>
            The journal is only as good as the 2-hour and 4-hour labels in it. This choice is saved with your journal
            settings, so it survives a reload. A reminder needs this tab to be open; for a closed tab add the
            check-ins to your calendar from the journal.
          </p>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={remindersOn}
              onChange={(event) => void toggleReminders(event.target.checked)}
            />
            <span>
              <b>Notify me when a check-in is due</b>
              A local browser notification for a log that is waiting for its label. Nothing leaves this device.
            </span>
          </label>
          {permission === 'denied' && (
            <p className="settings-hint">
              Notifications are blocked for this site. Allow them in the browser settings, or use calendar reminders.
            </p>
          )}
          {permission === 'unsupported' && (
            <p className="settings-hint">
              This browser cannot show local notifications. Calendar reminders still work.
            </p>
          )}
        </section>

        <section className="settings-card">
          <h2>Recovery points</h2>
          <p>
            One snapshot is stored on this device each day (the last seven are kept), plus one before every restore,
            import or wipe.
          </p>
          {snapshots.length ? (
            <ul className="snapshot-list">
              {snapshots.slice(0, 8).map((item) => (
                <li key={item.id}>
                  <div>
                    <b>{item.kind === 'auto' ? 'Daily snapshot' : item.reason}</b>
                    <small>
                      {new Date(item.createdAt).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {item.meals} meals · {item.entries} logs
                    </small>
                  </div>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => void handleRestorePoint(item)}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="settings-hint">No recovery point yet. One is stored the next time the journal opens.</p>
          )}
        </section>

        <section className="settings-card">
          <h2>CGM label import</h2>
          <p>
            This imports 2/4-hour meal labels, not a continuous CGM graph. Choose a Nightscout JSON, Libre/Dexcom CSV or
            generic CSV. The wizard previews columns, duplicates and the exact labels that will change.
          </p>
          <div className="settings-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => cgmInput.current?.click()}>
              <Icon name="upload" size={15} />
              Choose CGM file
            </button>
            <input
              ref={cgmInput}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void openCgmFile(file);
                event.target.value = '';
              }}
            />
          </div>
          <p className="settings-footnote">
            <Icon name="info" size={13} />
            Matching is an estimate; read the summary screen before applying labels. This is not dose or treatment advice.
          </p>
        </section>

        <section className="settings-card">
          <h2>Device and storage</h2>
          <p>IndexedDB is using about {formatBytes(storage.usage)} in this browser.</p>
          <div className="storage-visual">
            <div className="storage-visual-head">
              <span>Local usage</span>
              <b>{formatBytes(storage.usage)}</b>
            </div>
            <div className="storage-bar storage-bar-lg">
              <span style={{ width: `${Math.max(2, quotaPercent)}%` }} />
            </div>
            <div className="storage-visual-foot">
              <span>{storage.quota ? `${formatBytes(storage.quota)} browser quota` : 'No quota information'}</span>
              <span>{storage.persisted ? 'Persistent storage on' : 'Not persistent'}</span>
            </div>
          </div>
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handlePersist}
              disabled={storage.persisted}
            >
              <Icon name="shield" size={15} />
              {storage.persisted ? 'Protection on' : 'Request persistent storage'}
            </button>
            {installable && !isStandalone() && (
              <button type="button" className="btn btn-quiet btn-sm" onClick={handleInstall}>
                <Icon name="download" size={15} />
                Install app
              </button>
            )}
          </div>
          <p className="settings-footnote">
            <Icon name="info" size={13} />
            Persistent storage makes it harder for the browser to clear data to free space. A backup is still the
            safest option.
          </p>
        </section>

        <section className="settings-card">
          <h2>Data safety</h2>
          <p>
            Before a backup restore, CGM label import or “Delete all records”, one local recovery snapshot is kept.
            It covers meals, logs and settings, and never leaves this browser.
          </p>
          {safetySnapshot ? (
            <div className="backup-health is-fresh">
              <Icon name="shield" size={15} />
              <span>
                <b>{safetySnapshot.reason}</b>
                <br />
                {new Date(safetySnapshot.createdAt).toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </div>
          ) : (
            <div className="backup-health is-stale">
              <Icon name="info" size={15} />
              <span>No recovery snapshot yet. One is created before the next destructive action.</span>
            </div>
          )}
          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleRestoreSnapshot()}
              disabled={!safetySnapshot}
            >
              <Icon name="clock" size={15} />
              Restore last snapshot
            </button>
          </div>
          <p className="settings-footnote">
            <Icon name="info" size={13} /> Only the latest snapshot is kept; it is a recovery point, not a backup.
          </p>
        </section>

        <section className="settings-card">
          <h2>Data tools</h2>
          <p>Try the sample memory or start over from scratch.</p>
          <div className="settings-actions settings-actions-column">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReportOpen(true)}>
              <Icon name="chart" size={15} />
              Clinical summary / PDF
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={handleDemo}>
              <Icon name="spark" size={15} />
              Add sample data
            </button>
            <button type="button" className="btn btn-quiet btn-sm danger-text" onClick={handleClear}>
              <Icon name="trash" size={15} />
              Delete all records
            </button>
          </div>
          <div className="about-block">
            <Logo compact />
            <div>
              <b>SokeriPlate</b>
              <span>Version {APP_VERSION} · local-first PWA</span>
            </div>
          </div>
        </section>
      </div>

      <section className="settings-card settings-disclaimer">
        <span className="disclaimer-icon">
          <Icon name="info" size={18} />
        </span>
        <div>
          <h2>Important note</h2>
          <p>
            SokeriPlate is not a medical device; it does not provide diagnosis, treatment or insulin dose recommendations.
            All averages shown come from your own logs and only summarise the past. Make treatment decisions with your
            diabetes team. In an emergency, contact your local emergency services.
          </p>
        </div>
      </section>

      <Modal
        open={pendingImport !== null}
        onClose={() => {
          if (!applyingImport) setPendingImport(null);
        }}
        title="Backup ready"
        subtitle="Choose how to restore it."
        footer={
          <>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setPendingImport(null)}
              disabled={applyingImport !== null}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void applyImport('merge')}
              disabled={applyingImport !== null}
            >
              {applyingImport === 'merge' ? 'Merging…' : 'Merge with current'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void applyImport('replace')}
              disabled={applyingImport !== null}
            >
              {applyingImport === 'replace' ? 'Replacing…' : 'Replace with backup'}
            </button>
          </>
        }
      >
        {pendingImport && (
          <div className="import-preview">
            <div className="data-summary">
              <div className="data-row">
                <span>Meals: new / changed / same</span>
                <b>
                  {backupDiff?.meals.added ?? 0} / {backupDiff?.meals.updated ?? 0} / {backupDiff?.meals.unchanged ?? 0}
                </b>
              </div>
              <div className="data-row">
                <span>Logs: new / changed / same</span>
                <b>
                  {backupDiff?.entries.added ?? 0} / {backupDiff?.entries.updated ?? 0} /{' '}
                  {backupDiff?.entries.unchanged ?? 0}
                </b>
              </div>
              <div className="data-row">
                <span>Replace would remove</span>
                <b>
                  {backupDiff?.meals.removed ?? 0} meals · {backupDiff?.entries.removed ?? 0} logs
                </b>
              </div>
              <div className="data-row">
                <span>Backup date</span>
                <b>{new Date(pendingImport.exportedAt).toLocaleDateString('en-US')}</b>
              </div>
            </div>
            <p className="settings-footnote">
              <Icon name="info" size={13} />
              Merging keeps the current profile and targets; for matching IDs, the backup version wins. Replacing
              puts the backup in place of every record on this device.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={encryptedFile !== null}
        onClose={closeEncrypted}
        title="Encrypted backup"
        subtitle="Enter the backup password to open the file."
        footer={
          <>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={closeEncrypted}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void unlockBackup()}
              disabled={!unlockPassword || unlocking}
            >
              {unlocking ? 'Unlocking…' : 'Unlock'}
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="unlock-password">
            Backup password
          </label>
          <input
            id="unlock-password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={unlockPassword}
            onChange={(event) => setUnlockPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void unlockBackup();
            }}
          />
        </div>
      </Modal>

      <ClinicalReport open={reportOpen} onClose={() => setReportOpen(false)} />
      <CgmImportWizard
        open={cgmFile !== null}
        fileName={cgmFile?.name ?? ''}
        text={cgmFile?.text ?? ''}
        onClose={() => setCgmFile(null)}
      />

      {dialog}
    </>
  );
}
