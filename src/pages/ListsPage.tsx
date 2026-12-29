import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { dueLabel } from '../lib/i18n.ts';
import type { Status } from '../lib/state.ts';
import { Sources } from '../ui/Sources.tsx';
import { Icon, ItemProgress, ItemTitle } from '../ui/parts.tsx';

const ORDER: Status[] = ['memorized', 'learning', 'todo'];
let lastTab: Status = 'memorized';
/** The list to show when the page opens next. */
export const showList = (status: Status) => {
  lastTab = status;
};

export function ListsPage() {
  const { state, dispatch, t, today } = useApp();
  const [tab, setTab] = useState<Status>(lastTab);
  const items = state.items.filter((i) => i.status === tab);
  const empty = { memorized: t.emptyMemorized, learning: t.emptyLearning, todo: t.emptyTodo }[tab];

  return (
    <>
      <div className="page-head">
        <h1>{t.lists}</h1>
        <a className="btn small" href="#/add">
          <Icon name="plus" /> {t.add}
        </a>
      </div>
      <div className="segments" role="group" aria-label={t.lists}>
        {ORDER.map((status) => (
          <button
            key={status}
            aria-pressed={tab === status}
            onClick={() => {
              showList(status);
              setTab(status);
            }}
          >
            <b>{state.items.filter((i) => i.status === status).length}</b>
            {t[status]}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <div className="empty">
          <p>{empty}</p>
        </div>
      ) : (
        <ul className="cards">
          {items.map((item, index) => (
            <li key={item.id}>
              <a className="card" href={`#/item/${item.id}`}>
                <ItemTitle item={item} />
                {item.status === 'memorized' ? (
                  <small className="due">{dueLabel(item, today, t)}</small>
                ) : item.status === 'learning' || item.known.length > 0 ? (
                  <ItemProgress item={item} />
                ) : null}
              </a>
              {item.status === 'todo' && (
                <div className="card-actions">
                  <button
                    className="btn small"
                    onClick={() => dispatch({ type: 'setStatus', id: item.id, status: 'learning', today })}
                  >
                    {t.start}
                  </button>
                  {index > 0 && (
                    <button
                      className="btn small quiet"
                      onClick={() => dispatch({ type: 'moveFirst', id: item.id })}
                    >
                      <Icon name="up" /> {t.moveFirst}
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <a className="btn plain backup-link" href="#/backup">
        {t.backupTitle}
      </a>
      <a className="btn plain backup-link" href="#/tour">
        {t.tour}
      </a>
      <Sources />
    </>
  );
}
