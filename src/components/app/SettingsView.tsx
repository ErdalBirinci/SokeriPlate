import { useEffect, useRef, useState } from 'react';
import { downloadBackup, downloadEncryptedBackup, parseBackup } from '../../lib/backup';
import { parseCgmFile, suggestCgmLabels } from '../../lib/cgm';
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
import { isStandalone, onInstallAvailable, promptInstall } from '../../lib/pwa';
import { requestPersistence } from '../../lib/db';
import type { BackupPayload, GlucoseUnit, ImportMode } from '../../lib/types';
import { useApp } from '../../state/app';
import { Icon, Logo, Modal, Segmented, toast, useConfirm } from '../ui';

export function SettingsView() {
  const {
    settings,
    meals,
    entries,
    storage,
    updateSettings,
    updateEntry,
    loadDemo,
    clearData,
    importBackup,
    reloadStorage,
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
  const [backupPassword, setBackupPassword] = useState('');
  const [exportingBackup, setExportingBackup] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupPayload | null>(null);
  const [encryptedFile, setEncryptedFile] = useState<string | null>(null);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [applyingImport, setApplyingImport] = useState<ImportMode | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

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
      toast('Encrypted backup downloaded. Do not lose the password; it cannot be recovered.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The backup could not be created.', 'error');
    } finally {
      setExportingBackup(false);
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

  const applyImport = async (mode: ImportMode) => {
    if (!pendingImport || applyingImport) return;
    setApplyingImport(mode);
    try {
      await importBackup(pendingImport, mode);
      setPendingImport(null);
      toast(mode === 'merge' ? 'Backup merged with your current memory.' : 'Backup restored.');
    } catch (err) {
      // Keep the preview open so the user can retry without picking the file again.
      toast(err instanceof Error ? err.message : 'The backup could not be applied.', 'error');
    } finally {
      setApplyingImport(null);
    }
  };

  const importCgm = async (file: File) => {
    try {
      const readings = parseCgmFile(await file.text());
      if (!readings.length) throw new Error('No CGM readings were found in the file.');
      const suggestions = suggestCgmLabels(entries, readings, settings);
      if (!suggestions.length) {
        toast('No readings matched an empty label (±45 min).');
        return;
      }
      const ok = await confirm({
        title: 'Fill in CGM labels?',
        text: `${readings.length} readings found. ${suggestions.length} empty labels will be filled with the closest reading (±45 min). Existing labels are left untouched. Low readings are marked yellow.`,
        confirmLabel: 'Apply labels',
        danger: false,
      });
      if (!ok) return;
      for (const suggestion of suggestions) {
        await updateEntry(
          suggestion.entry.id,
          suggestion.slot === '2h'
            ? { cgm2h: suggestion.label, cgm2hValue: suggestion.mgdl }
            : { cgm4h: suggestion.label, cgm4hValue: suggestion.mgdl },
        );
      }
      toast(`${countLabel(suggestions.length, 'label')} filled from CGM data.`);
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
      text: `${countLabel(meals.length, 'meal')} and ${countLabel(entries.length, 'meal log')} will be deleted from this device. We recommend downloading a JSON backup first.`,
      confirmLabel: 'Delete everything',
    });
    if (!ok) return;
    try {
      await clearData();
      toast('All records deleted.');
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
          <h2>Backup</h2>
          <p>
            Your data stays on the device. A JSON backup is a single file; use it to move to another browser or archive.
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
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportBackup}>
              <Icon name="download" size={15} />
              Download JSON
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => void exportEncrypted()}
              disabled={backupPassword.length < 8 || exportingBackup}
            >
              <Icon name="shield" size={15} />
              {exportingBackup ? 'Preparing…' : 'Download encrypted'}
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
          <h2>CGM bridge</h2>
          <p>
            Choose a Nightscout JSON or date/glucose CSV file. Readings never leave the device; only empty 2-hour and
            4-hour labels are filled when the closest reading is within ±45 minutes.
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
                if (file) void importCgm(file);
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
              <span>Version 1.0 · local-first PWA</span>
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
                <span>Meals</span>
                <b>{pendingImport.meals.length}</b>
              </div>
              <div className="data-row">
                <span>Meal logs</span>
                <b>{pendingImport.entries.length}</b>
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

      {dialog}
    </>
  );
}
