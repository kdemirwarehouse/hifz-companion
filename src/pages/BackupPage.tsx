import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { backupName, readBackup, writeBackup, type Backup } from '../lib/backup.ts';
import { getProgress } from '../lib/progress.ts';
import { Celebration, Icon } from '../ui/parts.tsx';

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some phones read the file only after asking where to save it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function BackupPage() {
  const { state, dispatch, account, t, today } = useApp();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [result, setResult] = useState<'saved' | 'restored' | 'invalid' | null>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    const read = readBackup(await file.text().catch(() => ''), state);
    setBackup(read);
    setResult(read ? null : 'invalid');
  };

  const summary = (s: typeof state) =>
    t.backupSummary(s.items.length, getProgress(s, today).ayahs);

  return (
    <>
      <div className="page-head">
        <a className="chip" href="#/lists" aria-label={t.back}>
          <Icon name="back" />
        </a>
        <h1>{t.backupTitle}</h1>
      </div>
      <p>{account.status === 'in' ? t.backupHelpAccount : t.backupHelp}</p>

      <section>
        <h2>{t.backupSave}</h2>
        <p className="hint">{summary(state)}</p>
        <button
          className="btn"
          onClick={() => {
            download(backupName(today), writeBackup(state, today));
            setResult('saved');
          }}
        >
          {t.backupDownload}
        </button>
        {result === 'saved' && (
          <p className="hint" role="status">
            {t.backupSaved}
          </p>
        )}
      </section>

      <section>
        <h2>{t.backupRestore}</h2>
        <label className="btn quiet file">
          {t.backupChoose}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void open(e.target.files?.[0]);
              // Lets the same file be picked again.
              e.target.value = '';
            }}
          />
        </label>
        {backup && (
          <div className="restore" role="status">
            <p>
              <strong>{t.backupFound(backup.date)}</strong>
              <br />
              {summary(backup.state)}
            </p>
            <p>{t.backupReplace(state.items.length)}</p>
            <div className="row">
              <button
                className="btn grow"
                onClick={() => {
                  dispatch({ type: 'restore', state: backup.state });
                  setBackup(null);
                  setResult('restored');
                }}
              >
                {t.backupConfirm}
              </button>
              <button className="btn quiet" onClick={() => setBackup(null)}>
                {t.cancel}
              </button>
            </div>
          </div>
        )}
        {result === 'invalid' && (
          <p className="warn" role="alert">
            {t.backupInvalid}
          </p>
        )}
        {result === 'restored' && (
          <Celebration>{t.backupRestored}</Celebration>
        )}
      </section>
    </>
  );
}
