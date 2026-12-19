import { useRef, useState } from 'react';
import type { ViewLogRow } from './types.js';

/** The demo section's name, which Delete everything asks the author to type. */
export const DEMO_SECTION_NAME = 'Board memo: Alder Components';

/**
 * The privacy controls: the two switches, the view log, Delete everything and the retention line.
 * Calm and constant: nothing here animates. In the demo the switches and the log are demo state.
 */
export function Controls({
  viewLog,
  demo,
  sectionName,
  onDeleteEverything,
}: {
  viewLog: ViewLogRow[];
  demo: boolean;
  /** What the author must type to enable Delete. */
  sectionName: string;
  onDeleteEverything: () => void;
}) {
  const [siteOn, setSiteOn] = useState(true);
  const [sectionOn, setSectionOn] = useState(true);
  const [typed, setTyped] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmed = typed.trim().toLowerCase() === sectionName.trim().toLowerCase();

  return (
    <section className="controls" aria-labelledby="controls-title">
      <h2 id="controls-title">Privacy and controls</h2>

      <ul className="switches">
        <Switch id="sw-site" label="Site admin: Leak Tracer on for this site" on={siteOn} onChange={setSiteOn} />
        <Switch id="sw-section" label="Author: marking on for this section" on={sectionOn} onChange={setSectionOn} />
      </ul>

      <h3>View log</h3>
      {viewLog.length > 0 ? (
        <div className="log-wrap">
          <table className="log mono">
            <thead>
              <tr>
                <th scope="col">Account ID</th>
                <th scope="col">Version</th>
                <th scope="col">Time</th>
              </tr>
            </thead>
            <tbody>
              {viewLog.map((row) => (
                <tr key={row.accountId + row.time}>
                  <td>
                    <AccountId id={row.accountId} />
                  </td>
                  <td>{row.version}</td>
                  <td>{row.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="log-empty">No views are recorded.</p>
      )}
      {demo && <p className="demo-note">Demo rows: synthetic account IDs.</p>}

      <p className="retention">Viewing records and saved traces are deleted after 90 days.</p>

      <button
        type="button"
        className="btn btn-danger"
        onClick={() => {
          setTyped('');
          dialogRef.current?.showModal();
        }}
      >
        Delete everything
      </button>

      <dialog ref={dialogRef} className="confirm" aria-labelledby="confirm-title">
        <form method="dialog">
          <h2 id="confirm-title">Delete everything?</h2>
          <p>
            {demo
              ? 'In this demo, this clears the demo view log and the current trace. It cannot be undone.'
              : 'This deletes the view log and saved traces for this section. It cannot be undone.'}
          </p>
          <label htmlFor="confirm-name">
            Type the section name, {sectionName}, to confirm
          </label>
          <input
            id="confirm-name"
            value={typed}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value)}
            autoFocus
          />
          <div className="actions">
            <button type="submit" className="btn btn-quiet" value="cancel">
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-danger-bold"
              value="delete"
              disabled={!confirmed}
              onClick={() => onDeleteEverything()}
            >
              Delete everything
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}

/** An account ID may break after its site prefix ("712020:"), never mid-ID. */
function AccountId({ id }: { id: string }) {
  const at = id.indexOf(':');
  if (at < 0) return <>{id}</>;
  return (
    <>
      {id.slice(0, at + 1)}
      <wbr />
      <span className="nowrap">{id.slice(at + 1)}</span>
    </>
  );
}

function Switch({ id, label, on, onChange }: { id: string; label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <li className="switch-row">
      <span id={`${id}-label`}>{label}</span>
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={on}
        aria-labelledby={`${id}-label`}
        onClick={() => onChange(!on)}
      />
    </li>
  );
}
