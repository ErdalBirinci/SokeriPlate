import { useState } from 'react';
import { Icon, Logo } from '../ui';

export function LockScreen({ onUnlock }: { onUnlock: (passcode: string) => Promise<boolean> }) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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

  return (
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
        <button type="button" className="btn btn-primary lock-submit" onClick={() => void unlock()} disabled={busy || !passcode}>
          {busy ? 'Checking…' : 'Unlock journal'}
          {!busy && <Icon name="arrow" size={16} />}
        </button>
        <small className="lock-note">
          This is a screen lock, not vault encryption. Your data stays in this browser; keep an encrypted backup.
        </small>
      </div>
    </div>
  );
}