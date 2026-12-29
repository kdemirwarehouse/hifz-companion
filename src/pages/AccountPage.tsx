import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { ApiError, requestCode } from '../lib/api.ts';
import { Icon } from '../ui/parts.tsx';

const WAIT_SECONDS = 60;

export function AccountPage() {
  const { account, t } = useApp();
  return (
    <>
      <div className="page-head">
        <a className="chip" href="#/" aria-label={t.back}>
          <Icon name="back" />
        </a>
        <h1>{t.account}</h1>
      </div>
      {account.status === 'closed' ? (
        <p className="note">{t.accountClosed}</p>
      ) : account.status === 'in' ? (
        <SignedIn />
      ) : (
        <SignIn />
      )}
    </>
  );
}

function SignedIn() {
  const { account, t } = useApp();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <div className="panel">
        <strong className="email">{account.email}</strong>
        <p className="hint" role="status">
          {{ saved: t.listsSaved, saving: t.listsSaving, failed: t.listsWaiting }[account.saving]}
        </p>
      </div>
      <p>{t.accountHelp}</p>
      {failed && (
        <p className="warn" role="alert">
          {t.signOutFailed}
        </p>
      )}
      <div className="remove">
        <button
          className="btn plain wide"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setFailed(false);
            account.signOut().catch(() => {
              setBusy(false);
              setFailed(true);
            });
          }}
        >
          {t.signOut}
        </button>
        <p className="hint">{t.signOutHelp}</p>
      </div>
    </>
  );
}

function SignIn() {
  const { state, account, t } = useApp();
  const expired = account.status === 'expired';
  const [email, setEmail] = useState(account.email ?? '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const attempt = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(t.accountError[e instanceof ApiError ? e.reason : 'server']);
      setBusy(false);
      return false;
    }
    setBusy(false);
    return true;
  };
  const send = async () => {
    if (!(await attempt(() => requestCode(email, state.lang)))) return;
    setSent(true);
    setCode('');
    setWait(WAIT_SECONDS);
  };

  const problem = error && (
    <p className="warn" role="alert">
      {error}
    </p>
  );

  if (!sent) {
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <p>{expired ? t.sessionEnded : t.signInIntro}</p>
        <label className="field">
          {t.email}
          <input
            type="email"
            autoComplete="email"
            required
            // The lists on this device belong to this address.
            readOnly={expired}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {problem}
        <button className="btn" disabled={busy}>
          {t.sendCode}
        </button>
        {expired && (
          <button
            type="button"
            className="btn plain"
            onClick={() => {
              if (!confirm(t.otherAccountSure)) return;
              account.leave();
              setEmail('');
            }}
          >
            {t.otherAccount}
          </button>
        )}
        {!expired && <p className="hint">{t.signInHint}</p>}
      </form>
    );
  }

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void attempt(() => account.signIn(email, code));
      }}
    >
      <p role="status">{t.codeSent(email.trim())}</p>
      <label className="field">
        {t.code}
        <input
          className="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\s*([0-9]\s*){6}"
          title={t.codeFormat}
          maxLength={8}
          required
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      {problem}
      <button className="btn" disabled={busy}>
        {t.signIn}
      </button>
      <button type="button" className="btn quiet" disabled={busy || wait > 0} onClick={send}>
        {wait > 0 ? t.sendAgainIn(wait) : t.sendAgain}
      </button>
      {!expired && (
        <button
          type="button"
          className="btn plain"
          onClick={() => {
            setSent(false);
            setError('');
          }}
        >
          {t.changeEmail}
        </button>
      )}
    </form>
  );
}
