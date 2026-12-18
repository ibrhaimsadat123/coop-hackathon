import { useCallback, useEffect, useRef, useState } from 'react';
import { isForge, loadDemo, traceLeak } from './api.js';
import { Controls, DEMO_SECTION_NAME } from './Controls.js';
import { HowWeKnow } from './HowWeKnow.js';
import { Stage, type Status } from './Stage.js';
import { resultText } from './state.js';
import { T, WAIT_FOR_RESULT_AT } from './timeline.js';
import type { DemoScenario, TraceResponse, ViewLogRow } from './types.js';

/** The decided banner text (#44, #52). Shown verbatim; never animated, never cut. */
export const BANNER_TEXT =
  'This copy is marked for you. Each reader sees slightly different wording, and this app records that your account viewed this version so a leak can be traced.';

const params = new URLSearchParams(window.location.search);

function prefersReducedMotion(): boolean {
  return (
    document.documentElement.dataset.motion === 'reduce' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function App() {
  const [pasted, setPasted] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [response, setResponse] = useState<TraceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [t, setT] = useState(-1);
  const [copied, setCopied] = useState(false);
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [scenarioId, setScenarioId] = useState('');
  const [roster, setRoster] = useState<string[]>([]);
  const [viewLog, setViewLog] = useState<ViewLogRow[]>([]);
  const [howOpen, setHowOpen] = useState(false);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.colorMode ?? 'light');

  const responseRef = useRef<TraceResponse | null>(null);
  const skipRef = useRef(false);
  const frameRef = useRef(0);
  const runId = useRef(0);
  const announceRef = useRef<HTMLDivElement>(null);

  const finish = useCallback((res: TraceResponse) => {
    cancelAnimationFrame(frameRef.current);
    setResponse(res);
    setStatus('done');
    setT(T.end);
  }, []);

  const runTrace = useCallback(
    async (text: string) => {
      if (text.trim() === '') return;
      const id = ++runId.current;
      cancelAnimationFrame(frameRef.current);
      responseRef.current = null;
      skipRef.current = false;
      setResponse(null);
      setError(null);
      setCopied(false);
      setHowOpen(false);
      setStatus('scanning');
      setT(0);

      const reduce = prefersReducedMotion();
      if (!reduce) {
        // The clock: real time, except it waits at the first tick until the decoder has answered.
        let last = performance.now();
        let clock = 0;
        const tick = (now: number) => {
          if (id !== runId.current) return;
          clock += now - last;
          last = now;
          if (responseRef.current === null && clock > WAIT_FOR_RESULT_AT) clock = WAIT_FOR_RESULT_AT;
          if (clock >= T.end && responseRef.current) {
            finish(responseRef.current);
            return;
          }
          setT(clock);
          frameRef.current = requestAnimationFrame(tick);
        };
        frameRef.current = requestAnimationFrame(tick);
      }

      try {
        const res = await traceLeak(text);
        if (id !== runId.current) return;
        responseRef.current = res;
        setResponse(res);
        if (reduce || skipRef.current) finish(res);
      } catch (err) {
        if (id !== runId.current) return;
        cancelAnimationFrame(frameRef.current);
        setError(err instanceof Error ? err.message : String(err));
        setStatus('error');
      }
    },
    [finish],
  );

  const skip = useCallback(() => {
    if (status !== 'scanning') return;
    if (responseRef.current) finish(responseRef.current);
    else skipRef.current = true;
  }, [status, finish]);

  const reset = useCallback(() => {
    runId.current++;
    cancelAnimationFrame(frameRef.current);
    setStatus('idle');
    setResponse(null);
    setError(null);
    setPasted('');
    setScenarioId('');
    setT(-1);
  }, []);

  // Esc skips the sequence.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && status === 'scanning') {
        e.preventDefault();
        skip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, skip]);

  // Announce the verdict to screen readers once it is shown.
  useEffect(() => {
    if (status === 'done' && response && announceRef.current) {
      const r = response.result;
      announceRef.current.textContent = [r.text.verdict, ...[r.text.unjudged, r.text.matchesOriginal].filter(Boolean), r.text.disclaimer].join(' ');
    }
  }, [status, response]);

  // Dev only: demo scenarios, roster and view log; ?scenario=<id>&run=1 for captures.
  useEffect(() => {
    if (isForge) return;
    loadDemo()
      .then((d) => {
        setScenarios(d.scenarios);
        setViewLog(d.viewLog);
        setRoster(d.copies);
        const wanted = params.get('scenario');
        const s = d.scenarios.find((x) => x.id === wanted);
        if (s) {
          setScenarioId(s.id);
          setPasted(s.text);
          if (params.get('run') === '1') {
            if (params.get('how') === '1') setTimeout(() => setHowOpen(true), 0);
            void runTrace(s.text);
          }
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, [runTrace]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.colorMode = next;
    setTheme(next);
  };

  const copyResult = async () => {
    if (!response) return;
    try {
      await navigator.clipboard.writeText(resultText(response.result));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const deleteEverything = () => {
    reset();
    setViewLog([]);
  };

  const locked = status === 'scanning';

  return (
    <div className="page">
      {!isForge && (
        <div className="devbar" role="region" aria-label="Demo data controls">
          <label>
            Demo data
            <select
              value={scenarioId}
              onChange={(e) => {
                const s = scenarios.find((x) => x.id === e.target.value);
                setScenarioId(e.target.value);
                if (s) setPasted(s.text);
              }}
              disabled={locked}
            >
              <option value="">Fill the paste area with a demo input</option>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <span>Synthetic viewers and copies of the demo memo. No real people.</span>
          <button type="button" className="push" onClick={toggleTheme}>
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      )}

      <div className="banner-wrap">
        <div className="banner" role="status">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M4 1.75h5.5L12.25 4.5v9.75H4zM9.25 1.75V4.75h3M6 8h4.5M6 10.5h2.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
          </svg>
          <span>{BANNER_TEXT}</span>
        </div>
        <p className="banner-caption">Readers of this section see this banner.</p>
      </div>

      <h1 className="title">Trace a leak</h1>
      <p className="lede">Paste the leaked passage exactly as you found it. Leak Tracer reads the marks in it and compares them with every copy of this section.</p>

      <form
        className={`paste${locked ? ' is-locked' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          void runTrace(pasted);
        }}
      >
        <label htmlFor="pasted">Leaked text</label>
        <div className="paste-box">
        <textarea
          id="pasted"
          value={pasted}
          readOnly={locked}
          spellCheck={false}
          placeholder="Paste the leaked passage here"
          onChange={(e) => setPasted(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void runTrace(pasted);
            }
          }}
        />
        </div>
        <div className="paste-row">
          <button type="submit" className="btn btn-primary" disabled={locked || pasted.trim() === ''}>
            Trace
          </button>
          <span className="hint mono">[ Enter ] trace · [ Shift Enter ] new line</span>
        </div>
      </form>

      <Stage
        status={status}
        response={response}
        t={t}
        roster={roster}
        error={error}
        onSkip={skip}
        onCopy={copyResult}
        onReset={reset}
        copied={copied}
      />
      <div ref={announceRef} className="sr-only" role="status" aria-live="polite" />

      {status === 'done' && response && <HowWeKnow response={response} open={howOpen} onToggle={setHowOpen} />}

      {/* Demo build only. Its switches and Delete everything change only this screen's state and never
          call the app, so the Forge build leaves them out. The real ones are in the block's other tabs. */}
      {!isForge && (
        <Controls viewLog={viewLog} demo sectionName={DEMO_SECTION_NAME} onDeleteEverything={deleteEverything} />
      )}
    </div>
  );
}
