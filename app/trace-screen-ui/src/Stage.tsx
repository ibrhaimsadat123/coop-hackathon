import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { stateLabel, stepsFor, survivorsOf, toneOf, verdictNotes, verdictWords, type Word } from './state.js';
import { STEP_COUNT, T, WAIT_FOR_RESULT_AT, ringProgress, stepState, stepTick } from './timeline.js';
import { isForge } from './api.js';
import type { TraceResponse } from './types.js';

export type Status = 'idle' | 'scanning' | 'done' | 'error';

interface StageProps {
  status: Status;
  response: TraceResponse | null;
  /** Clock in ms since Trace was pressed. */
  t: number;
  /** Copy names known before a trace (demo roster); a response replaces them. */
  roster: string[];
  error: string | null;
  onSkip: () => void;
  onCopy: () => void;
  onReset: () => void;
  copied: boolean;
}

const RING_R = 60;
const RING_C = 2 * Math.PI * RING_R;

export function Stage(props: StageProps) {
  const { status, response, error, onSkip, onCopy, onReset, copied } = props;
  const t = status === 'done' ? Number.POSITIVE_INFINITY : status === 'scanning' ? props.t : -1;
  const result = response?.result ?? null;
  const copies = response?.copies ?? props.roster;
  const steps = stepsFor(response, copies.length);
  const revealed = status === 'done' || (status === 'scanning' && t >= T.revealAt);
  const settled = status === 'done';
  const waiting = status === 'scanning' && response === null && t >= WAIT_FOR_RESULT_AT;
  const tone = result && revealed ? toneOf(result) : undefined;

  // The running label turns to the verdict at the reveal, in the state colour (never beside purple).
  const running = revealed ? '[ VERDICT ]' : status === 'scanning' ? '[ SCANNING ]' : status === 'error' ? '[ STOPPED ]' : '[ READY ]';

  // Which copies stay lit after the subtraction.
  const survivors = result && response && t >= T.dimAt ? survivorsOf(response) : null;

  // Ring: marks read out of marks in total, filled by the clock (stroke-dashoffset only).
  const progress = status === 'idle' || status === 'error' || !result ? 0 : status === 'done' ? 1 : ringProgress(t);
  const ratio = result && result.slots.total > 0 ? result.slots.found / result.slots.total : 0;
  const shownFound = result ? Math.round(result.slots.found * progress) : null;
  const offset = RING_C * (1 - ratio * progress);

  const fillScale = status === 'done' ? 1 : status === 'scanning' ? stepFill(t) : 0;
  const current = currentStep(t, status);

  return (
    <section
      className={`stage${revealed ? ' is-revealed' : ''}${settled ? ' is-settled' : ''}`}
      data-status={status}
      data-tone={tone}
      aria-labelledby="stage-title"
    >
      <div className="stage-head">
        <h2 id="stage-title" className="mono running">
          {running}
        </h2>
        {status === 'scanning' ? (
          <button type="button" className="btn-text" onClick={onSkip}>
            [ Esc ] Skip
          </button>
        ) : null}
      </div>

      <div className="stage-body">
        <div className="stage-grid">
          <div className="left">
            <ol className="steps" aria-label="What the decoder does">
              <span className="steps-rail" aria-hidden="true" />
              <span className="steps-fill" aria-hidden="true" style={{ transform: `scaleY(${fillScale})` }} />
              {steps.map((s, i) => {
                const st = status === 'done' ? 'done' : status === 'scanning' ? stepState(i, t) : 'waiting';
                return (
                  <li key={s.n} className={`step${waiting && i === 0 ? ' is-waiting' : ''}`} data-state={st}>
                    <span className="step-dot" aria-hidden="true" />
                    <span className="step-label mono">
                      <span className="step-n">{s.n}</span>
                      <span>{st === 'active' ? `${s.active}\u2026` : s.label}</span>
                    </span>
                    <span className="step-outcome mono">
                      <Tick />
                      {st === 'done' ? s.outcome : ' '}
                    </span>
                  </li>
                );
              })}
            </ol>
            {current !== null && (
              <p className="step-current mono" aria-hidden="true">
                <span className="step-n">{steps[current]!.n}</span>
                <span>
                  {status === 'scanning' && stepState(current, t) === 'active'
                    ? `${steps[current]!.active}\u2026`
                    : steps[current]!.label}
                </span>
                {(status === 'done' || stepState(current, t) === 'done') && (
                  <span className="step-outcome">{steps[current]!.outcome}</span>
                )}
              </p>
            )}

            {copies.length > 0 && (
              <div className="copies">
                <div className="copies-head">
                  <span className="mono">[ Copies ]</span>
                  {/* Only the demo build uses synthetic viewers. On the site the list holds viewers and labels, so it says Copies. */}
                  <span className="mono">{isForge ? 'Copies' : 'Demo viewers'}</span>
                </div>
                <ul aria-label="Copies compared">
                  {copies.map((name) => (
                    <li
                      key={name}
                      className="copy"
                      data-fate={survivors ? (survivors.has(name) ? 'kept' : 'out') : undefined}
                    >
                      <span className="copy-mark" aria-hidden="true" />
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="readout">
            <div className="ring-row">
              <div className="ring" aria-hidden="true">
                <svg width="136" height="136" viewBox="0 0 136 136">
                  <circle className="ring-track" cx="68" cy="68" r={RING_R} fill="none" strokeWidth="6" />
                  <circle
                    className="ring-scan"
                    cx="68"
                    cy="68"
                    r={RING_R}
                    fill="none"
                    strokeWidth="6"
                    strokeDasharray={RING_C}
                    strokeDashoffset={offset}
                  />
                  <circle
                    className="ring-tone"
                    cx="68"
                    cy="68"
                    r={RING_R}
                    fill="none"
                    strokeWidth="6"
                    strokeDasharray={RING_C}
                    strokeDashoffset={offset}
                  />
                </svg>
                <div className="ring-num">
                  <span className="ring-big">{shownFound ?? '–'}</span>
                  <span className="ring-of mono">/ {result ? result.slots.total : '–'}</span>
                </div>
              </div>
              <div className="ring-caption">
                <span className="mono">Marks read</span>
                {result && (status === 'scanning' || status === 'done') && (
                  <span className="mono state-label">{stateLabel(result)}</span>
                )}
                {result && result.slots.setAside > 0 && status === 'done' && (
                  <span className="mono">{result.slots.setAside} set aside</span>
                )}
                {result && result.unjudged > 0 && status === 'done' && (
                  <span className="mono">{result.unjudged} unjudged</span>
                )}
              </div>
            </div>

          </div>

          <div className="verdict-block">
            {status === 'idle' && <p className="verdict-idle">Paste a leaked passage, then press Trace.</p>}
            {status === 'error' && (
              <p className="stage-error" role="alert">
                The trace did not run: {error}
              </p>
            )}
            {result && (status === 'scanning' || status === 'done') && (
              <>
                <VerdictSentence
                  words={verdictWords(result)}
                  t={t}
                  animate={status === 'scanning'}
                />
                <div className="fade-late">
                  {verdictNotes(result).length > 0 && (
                    <ul className="notes">
                      {verdictNotes(result).map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  )}
                  <p className="disclaimer">{result.text.disclaimer}</p>
                  {result.verdict === 'shortlist' && (
                    <table className="rows">
                      <caption className="sr-only">Possible copies, in the decoder's order</caption>
                      <thead>
                        <tr>
                          <th scope="col">Copy</th>
                          <th scope="col">Marks</th>
                          <th scope="col">Odds of a wrong match</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.candidates.map((c) => (
                          <tr key={c.candidateId}>
                            <td>{c.name}</td>
                            <td className="num">{c.text.matched}</td>
                            <td className="num">{c.text.odds}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {settled && (
                    <div className="actions">
                      <button type="button" className="btn btn-quiet" onClick={onCopy}>
                        {copied ? 'Copied' : 'Copy result'}
                      </button>
                      <button type="button" className="btn btn-quiet" onClick={onReset}>
                        Trace another
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** How far the progress line has filled down the step list. */
function stepFill(t: number): number {
  let done = 0;
  for (let i = 0; i < STEP_COUNT; i++) if (t >= stepTick(i)) done = i + 1;
  return done / STEP_COUNT;
}

/** The step shown on one line in a narrow frame. */
function currentStep(t: number, status: Status): number | null {
  if (status === 'done') return STEP_COUNT - 1;
  if (status !== 'scanning') return null;
  let cur = 0;
  for (let i = 0; i < STEP_COUNT; i++) if (stepState(i, t) !== 'waiting') cur = i;
  return cur;
}

function Tick() {
  return (
    <svg className="tick" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.5 4.8 9 10 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The decoder's verdict sentence, verbatim. While the reveal plays it is measured into lines and
 * each line rises out of a mask, top to bottom; once settled it is plain text again, so it reflows.
 */
function VerdictSentence({ words, t, animate }: { words: Word[]; t: number; animate: boolean }) {
  const measureRef = useRef<HTMLParagraphElement>(null);
  const [lines, setLines] = useState<Word[][] | null>(null);
  const key = words.map((w) => w.text).join(' ');

  useLayoutEffect(() => {
    if (!animate) {
      setLines(null);
      return;
    }
    const el = measureRef.current;
    if (!el) return;
    const spans = [...el.querySelectorAll<HTMLSpanElement>('[data-w]')];
    const grouped: Word[][] = [];
    let top: number | null = null;
    spans.forEach((s, i) => {
      if (top === null || Math.abs(s.offsetTop - top) > 4) {
        grouped.push([]);
        top = s.offsetTop;
      }
      grouped[grouped.length - 1]!.push(words[i]!);
    });
    setLines(grouped);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, animate]);

  const lit = !animate || t >= T.nameAt;
  const cls = `verdict${lit ? ' is-named-lit' : ''}`;
  const word = (w: Word, key: number) => (
    <span key={key} data-w className={w.isName ? 'w-name' : undefined}>
      {w.text}
    </span>
  );
  // Consecutive words of the odds phrase share one nowrap span, so "1 in N" never splits.
  const renderWords = (ws: Word[]) => {
    const out: ReactNode[] = [];
    for (let i = 0; i < ws.length; i++) {
      if (i > 0) out.push(' ');
      const g = ws[i]!.keep;
      if (g !== null) {
        const group: ReactNode[] = [];
        let j = i;
        for (; j < ws.length && ws[j]!.keep === g; j++) {
          if (j > i) group.push(' ');
          group.push(word(ws[j]!, j));
        }
        out.push(
          <span key={`k${i}`} className="w-keep">
            {group}
          </span>,
        );
        i = j - 1;
      } else {
        out.push(word(ws[i]!, i));
      }
    }
    return out;
  };

  if (animate && lines) {
    return (
      <p className={cls} aria-hidden="true">
        {lines.map((line, i) => (
          <span key={i} className={`vline${t >= T.linesAt + i * T.lineStagger ? ' is-shown' : ''}`}>
            <span className="vline-inner">{renderWords(line)}</span>
          </span>
        ))}
      </p>
    );
  }
  return (
    <p ref={measureRef} className={cls} aria-hidden={animate ? 'true' : undefined} style={animate ? { visibility: 'hidden' } : undefined}>
      {renderWords(words)}
    </p>
  );
}
