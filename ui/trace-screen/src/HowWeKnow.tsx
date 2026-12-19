import { useState } from 'react';
import { evidenceLines } from './state.js';
import type { TraceResponse } from './types.js';

const FIRST_ROWS = 10;

/** "How we know": the decoder's evidence, gap and more-text lines, its counts and its rows. */
export function HowWeKnow({
  response,
  open,
  onToggle,
}: {
  response: TraceResponse;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const r = response.result;
  const [all, setAll] = useState(false);
  const rows = all ? r.candidates : r.candidates.slice(0, FIRST_ROWS);
  return (
    <details className="how" open={open} onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M4.5 2.5 8 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="mono">[ How we know ]</span>
      </summary>
      <div className="how-body">
        <ul className="how-lines">
          {evidenceLines(r).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="counts mono">
          <span>
            Marks read <b>{r.slots.found} / {r.slots.total}</b>
          </span>
          <span>
            Set aside <b>{r.slots.setAside}</b>
          </span>
          <span>
            Copies <b>{response.copies.length}</b>
          </span>
          <span>
            Unjudged <b>{r.unjudged}</b>
          </span>
        </p>
        {rows.length > 0 && (
          <table className="rows">
            <caption className="sr-only">Every copy the decoder listed, in its order</caption>
            <thead>
              <tr>
                <th scope="col">Copy</th>
                <th scope="col">Marks</th>
                <th scope="col">Odds of a wrong match</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.candidateId}>
                  <td>{c.name}</td>
                  <td className="num">{c.text.matched}</td>
                  <td className="num">{c.text.odds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!all && r.candidates.length > FIRST_ROWS && (
          <div className="actions">
            <button type="button" className="btn btn-quiet" onClick={() => setAll(true)}>
              Show all {r.candidates.length}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
