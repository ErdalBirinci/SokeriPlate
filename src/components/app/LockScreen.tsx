import { useState } from 'react';
import { Icon, Logo, toast, useConfirm } from '../ui';

export function LockScreen({
  onUnlock,
  onReset,
}: {
  onUnlock: (passcode: string) => Promise<boolean>;
  onReset: () => void;
}) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { confirm, dialog } = useConfirm();

  const unlock = async () => {
    if (!passcode || busy) return;
    setBusy(true);
    setError('');
    try {
      const ok = await onUnlock(passcode);
      if (!ok) setError('That passcode does not match. Try again.');
    } catch {
      setError('The app could not be unlocked on this device.');
    } finally {
      setBusy(false);
    }
  };

  const resetLock = async () => {
    const ok = await confirm({
      title: 'Reset the app lock?',
      text: 'This removes only the local screen-lock passcode. Your meals, logs and settings stay in this browser. Anyone who can open this browser can read them until you set a new passcode in Settings. This is not encryption.',
      confirmLabel: 'Reset app lock',
      cancelLabel: 'Keep lock',
    });
    if (!ok) return;
    onReset();
    toast('App lock reset. Your records are still in this browser.');
  };

  return (
    <>
      <div className="lock-screen">
        <div className="lock-card">
          <Logo />
          <span className="lock-orbit" aria-hidden="true" />
          <span className="lock-icon">
            <Icon name="shield" size={20} />
          </span>
          <h1>Your journal is locked</h1>
          <p>Enter your local app passcode to open this browser’s meal memory.</p>
          <div className="field">
            <label className="field-label" htmlFor="app-lock-passcode">
              App passcode
            </label>
            <input
              id="app-lock-passcode"
              className="input"
              type="password"
              autoComplete="current-password"
              aria-describedby="lock-privacy-note"
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void unlock();
              }}
              autoFocus
            />
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary lock-submit"
            onClick={() => void unlock()}
            disabled={busy || !passcode}
          >
            {busy ? 'Checking…' : 'Unlock journal'}
            {!busy && <Icon name="arrow" size={16} />}
          </button>
          <div className="lock-privacy" id="lock-privacy-note">
            <Icon name="shield" size={16} />
            <span>
              <b>Screen lock only — not encryption.</b> It hides the journal, but it does not encrypt the IndexedDB
              record. Keep an encrypted backup for real protection.
            </span>
          </div>
          <button type="button" className="mini-link lock-forgot" onClick={() => void resetLock()}>
            Forgot passcode? Reset app lock
          </button>
        </div>
      </div>
      {dialog}
    </>
  );
}
