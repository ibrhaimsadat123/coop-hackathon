import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Button,
  Checkbox,
  Frame,
  Heading,
  Label,
  SectionMessage,
  Spinner,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Stack,
  Text,
  TextArea,
  Textfield,
  Toggle,
} from "@forge/react";
import { invoke } from "@forge/bridge";
import type { Check, View } from "../logic";
import { copyToClipboard } from "./clipboard";
import type { CheckResult, LabelResponse, Overview, TraceResponse, TraceView } from "../blocks";
import type { Switches } from "../switches";
import type { LogView } from "../log";

// The browser sends nothing about who it is or which page it is on.
// The resolver decides, from Forge's own context, what this viewer gets.

const DEFAULT_AUDIENCE = "10";

/** Shows text with its line breaks, one Text per non-empty line. */
function Paragraphs({ text }: { text: string }) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  return (
    <Stack space="space.100">
      {lines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
    </Stack>
  );
}

function ProtectForm({
  initialText,
  initialSectionOn,
  onSaved,
  onCancel,
}: {
  initialText?: string;
  /** The author's switch for this section (#45). Off for a new section. */
  initialSectionOn?: boolean;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initialText ?? "");
  const [sectionOn, setSectionOn] = useState(initialSectionOn ?? false);
  const [audience, setAudience] = useState(DEFAULT_AUDIENCE);
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Ids of the swap spots the author unticked. Undefined until the first check of this text, so the
  // server can start with the spots unticked last time (when the author changes a protected text).
  const [excluded, setExcluded] = useState<number[] | undefined>(undefined);

  // Any change to the input makes the last check stale, so Protect is hidden until the next check.
  const edit = (update: () => void) => {
    update();
    setCheck(null);
    setError(null);
  };

  const runCheck = async (unticked: number[] | undefined) => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("checkText", { text, expectedAudience: audience, excludedSlots: unticked })) as CheckResult;
      setCheck(result);
      if (result.ok) setExcluded(result.slots.filter((s) => !s.ticked).map((s) => s.id));
    } catch {
      setError("Could not check the text. Try again.");
    } finally {
      setBusy(false);
    }
  };

  // Ticking or unticking a spot checks again at once, so the meter always matches the ticks.
  const toggle = (id: number) => {
    const current = excluded ?? [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setExcluded(next);
    if (check && check.ok) {
      setCheck({ ...check, slots: check.slots.map((s) => (s.id === id ? { ...s, ticked: !s.ticked } : s)) });
    }
    void runCheck(next);
  };

  const runProtect = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("protectBlock", { text, expectedAudience: audience, excludedSlots: excluded ?? [], sectionOn })) as Check;
      if (result.ok) onSaved();
      else setError(result.reason);
    } catch {
      setError("Could not protect the section. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const ticked = check && check.ok ? check.slots.filter((s) => s.ticked).length : 0;

  return (
    <Stack space="space.100">
      <Text>
        Paste the text to protect with Ctrl+V. Do not type it. Each viewer will see their own reworded copy.
      </Text>
      <Label labelFor="protect-text">Text to protect</Label>
      <TextArea
        id="protect-text"
        value={text}
        onChange={(e) =>
          edit(() => {
            setText(e.target.value);
            // Spot ids belong to one text, so a new text starts its ticks again.
            setExcluded(undefined);
          })
        }
        isDisabled={busy}
      />
      <Label labelFor="protect-audience">Expected readers</Label>
      <Textfield
        id="protect-audience"
        type="number"
        value={audience}
        onChange={(e) => edit(() => setAudience(e.target.value))}
        isDisabled={busy}
      />
      <Button onClick={() => runCheck(excluded)} isDisabled={busy || text.trim() === ""}>
        Check this text
      </Button>

      {check && !check.ok && (
        <SectionMessage appearance="error">
          <Text>This text cannot be protected. {check.reason}</Text>
        </SectionMessage>
      )}

      {check && check.ok && (
        <Stack space="space.100">
          <SectionMessage appearance={check.level === "refuse" ? "error" : check.level === "warn" ? "warning" : "success"}>
            <Text>{check.meter}</Text>
            {check.warning ? <Text>{check.warning}</Text> : null}
          </SectionMessage>
          <Heading as="h4">Swaps</Heading>
          <Text>
            {`${ticked} of ${check.slots.length} swap spots ticked. Each copy uses one wording or the other at each ticked spot. Untick a spot to keep your own wording there in every copy.`}
          </Text>
          <Stack space="space.050">
            {check.slots.map((s) => (
              <Checkbox
                key={s.id}
                isChecked={s.ticked}
                isDisabled={busy}
                onChange={() => toggle(s.id)}
                label={`${s.forms[0]} / ${s.forms[1]} (${s.family}): "${s.context}"`}
              />
            ))}
          </Stack>
          {/* The author's switch (#45). Readers get no text until it and the site switch are both on. */}
          <Checkbox
            isChecked={sectionOn}
            isDisabled={busy}
            onChange={() => setSectionOn(!sectionOn)}
            label="Turn Leak Tracer on for this section. Readers see no text until this and the site switch are both on."
          />
          <Button appearance="primary" onClick={runProtect} isDisabled={busy || check.level === "refuse"}>
            Protect this section
          </Button>
        </Stack>
      )}

      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {onCancel && (
        <Button appearance="subtle" onClick={onCancel} isDisabled={busy}>
          Cancel
        </Button>
      )}
    </Stack>
  );
}

/** Author only: both switch states (#45), and the author's own switch. */
function SwitchesPanel({ switches, onChange }: { switches: Switches | null; onChange: (s: Switches) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!switches) return <Spinner label="Loading switches" />;
  if (!switches.ok) {
    return (
      <SectionMessage appearance="error">
        <Text>{switches.reason}</Text>
      </SectionMessage>
    );
  }
  const change = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("setSectionSwitch", { on: !switches.section })) as Switches;
      if (result.ok) onChange(result);
      else setError(result.reason);
    } catch {
      setError("The switch could not be changed. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const live = switches.site && switches.section;
  return (
    <Stack space="space.100">
      <Text>{`Site switch: ${switches.site ? "on" : "off"}. A site admin changes it on the Leak Tracer settings page in Confluence admin.`}</Text>
      <Toggle id="section-switch" label="Leak Tracer on for this section" isChecked={switches.section} isDisabled={busy} onChange={change} />
      <Text>{`This section: ${switches.section ? "on" : "off"}.`}</Text>
      <SectionMessage appearance={live ? "success" : "warning"}>
        <Text>
          {live
            ? "Both switches are on. Each reader sees their own marked copy."
            : "Readers see no text, and nothing is marked or recorded, until both switches are on."}
        </Text>
      </SectionMessage>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

function AuthorView({ original, onSaved }: { original: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [switches, setSwitches] = useState<Switches | null>(null);
  const loadSwitches = () => {
    invoke("getSwitches")
      .then((result) => setSwitches(result as Switches))
      .catch(() => setSwitches({ ok: false, reason: "Could not load the switches." }));
  };
  useEffect(loadSwitches, []);
  if (editing) {
    return (
      <ProtectForm
        initialText={original}
        initialSectionOn={switches?.ok ? switches.section : false}
        onSaved={() => {
          setEditing(false);
          loadSwitches();
          onSaved();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }
  return (
    <Tabs id="author-tabs">
      <TabList>
        <Tab>Text</Tab>
        <Tab>Label copies</Tab>
        <Tab>Trace</Tab>
        <Tab>Log</Tab>
      </TabList>
      <TabPanel>
        <Stack space="space.100">
          <SwitchesPanel switches={switches} onChange={setSwitches} />
          <SectionMessage appearance="information">
            <Text>You are the author. You always see the original. Others see their own copy when both switches are on.</Text>
          </SectionMessage>
          <Paragraphs text={original} />
          <Button onClick={() => setEditing(true)}>Change the text</Button>
        </Stack>
      </TabPanel>
      <TabPanel>
        <LabelPanel />
      </TabPanel>
      <TabPanel>
        {/* The trace screen (#46), a Custom UI resource. Its calls go to the "trace" resolver. */}
        <Frame resource="trace-screen" />
      </TabPanel>
      <TabPanel>
        <LogPanel onDeleted={onSaved} />
      </TabPanel>
    </Tabs>
  );
}

/** Author only: make a marked copy for a label, such as "Board pack", to paste somewhere else. */
const METER_APPEARANCE = { green: "success", amber: "warning", red: "error" } as const;

/** Author only: the meter, the labels of the current version and every logged viewer. */
function OverviewView({ overview }: { overview: Overview | null }) {
  if (!overview) return <Spinner label="Loading copies" />;
  if (!overview.ok) {
    return (
      <SectionMessage appearance="error">
        <Text>{overview.reason}</Text>
      </SectionMessage>
    );
  }
  return (
    <Stack space="space.100">
      <SectionMessage appearance={METER_APPEARANCE[overview.meter.colour]}>
        <Text>{overview.meter.text}</Text>
        {overview.meter.reason ? <Text>{overview.meter.reason}</Text> : null}
      </SectionMessage>
      <Text>{`Version ${overview.version}: ${overview.issued} copies out, ${overview.expectedAudience} readers expected.`}</Text>
      <Heading as="h4">{`Labels (${overview.labels.length})`}</Heading>
      {overview.labels.length === 0 ? (
        <Text>No label copies yet.</Text>
      ) : (
        overview.labels.map((l) => (
          <Text key={l.label}>{`${l.label}: handed out ${l.timesIssued} ${l.timesIssued === 1 ? "time" : "times"}, first on ${l.firstIssued}`}</Text>
        ))
      )}
      <Heading as="h4">{`Viewers (${overview.viewers.length})`}</Heading>
      {overview.viewers.length === 0 ? (
        <Text>Nobody has seen a copy yet.</Text>
      ) : (
        overview.viewers.map((v) => (
          <Text key={`${v.accountId}@${v.version}`}>{`${v.accountId}: saw version ${v.version}, last on ${v.lastSeen}`}</Text>
        ))
      )}
    </Stack>
  );
}

function LabelPanel() {
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<LabelResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [copied, setCopied] = useState<"copied" | "blocked" | null>(null);

  const loadOverview = () => {
    invoke("getOverview")
      .then((result) => setOverview(result as Overview))
      .catch(() => setOverview({ ok: false, reason: "Could not load the list of copies." }));
  };
  useEffect(loadOverview, []);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResponse(null);
    try {
      setCopied(null);
      setResponse((await invoke("issueLabel", { label })) as LabelResponse);
    } catch {
      setError("Could not make the copy. Try again.");
    } finally {
      setBusy(false);
      loadOverview();
    }
  };

  return (
    <Stack space="space.100">
      <Text>
        Give a copy a label, for example Board pack, when it goes somewhere other than this page. The same label
        always gives the same copy.
      </Text>
      <Label labelFor="label-name">Label</Label>
      <Textfield
        id="label-name"
        value={label}
        onChange={(e) => {
          setLabel(e.target.value);
          setResponse(null);
        }}
        isDisabled={busy}
      />
      <Button appearance="primary" onClick={run} isDisabled={busy || label.trim() === ""}>
        Make copy
      </Button>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {response && !response.ok && (
        <SectionMessage appearance="error">
          <Text>{response.reason}</Text>
        </SectionMessage>
      )}
      {response && response.ok && (
        <Stack space="space.100">
          <SectionMessage appearance="success">
            <Text>
              {response.reissued
                ? `Same copy as before for "${response.label}". Handed out ${response.timesIssued} times.`
                : `New copy for "${response.label}".`}
            </Text>
          </SectionMessage>
          <Label labelFor="label-copy">{`Copy for "${response.label}"`}</Label>
          <TextArea id="label-copy" value={response.copy} isReadOnly />
          {/* The notice is apart from the marked text: the Copy button never copies it. */}
          <SectionMessage appearance="information">
            <Text>{response.notice}</Text>
          </SectionMessage>
          <Button
            appearance="primary"
            onClick={async () => setCopied((await copyToClipboard(response.copy)) ? "copied" : "blocked")}
          >
            Copy
          </Button>
          {copied === "copied" && <Text>Copied. Only the marked text was copied, not the notice.</Text>}
          {copied === "blocked" && (
            <SectionMessage appearance="warning">
              <Text>Copying is blocked here. Click in the box above, press Ctrl+A, then Ctrl+C.</Text>
            </SectionMessage>
          )}
        </Stack>
      )}
      <OverviewView overview={overview} />
    </Stack>
  );
}

/**
 * The old Trace tab, from before the trace screen (#46). Kept until the Frame is confirmed on the
 * site, so going back is one line: put <TracePanel /> back in the Trace tab.
 * Author only: paste a leaked text and see whose copy it is. Shows the decoder's strings as they are.
 */
function TracePanel() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<TraceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResponse(null);
    try {
      setResponse((await invoke("traceBlock", { text })) as TraceResponse);
    } catch {
      setError("Could not run the trace. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack space="space.100">
      <Text>Paste the leaked text, then click Trace. It is checked against every copy ever shown.</Text>
      <Label labelFor="trace-text">Leaked text</Label>
      <TextArea
        id="trace-text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setResponse(null);
        }}
        isDisabled={busy}
      />
      <Button appearance="primary" onClick={run} isDisabled={busy || text.trim() === ""}>
        Trace
      </Button>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {response && !response.ok && (
        <SectionMessage appearance="error">
          <Text>{response.reason}</Text>
        </SectionMessage>
      )}
      {response && response.ok && response.message && (
        <SectionMessage appearance="information">
          <Text>{response.message}</Text>
        </SectionMessage>
      )}
      {response && response.ok && response.result && <TraceResultView result={response.result} />}
    </Stack>
  );
}

function TraceResultView({ result }: { result: TraceView }) {
  return (
    <Stack space="space.100">
      <SectionMessage
        appearance={result.kind === "named" ? "success" : result.kind === "shortlist" ? "warning" : "information"}
      >
        <Text>{result.verdict}</Text>
        {result.evidence ? <Text>{result.evidence}</Text> : null}
        {result.gap ? <Text>{result.gap}</Text> : null}
        {result.matchesOriginal ? <Text>{result.matchesOriginal}</Text> : null}
        {result.unjudged ? <Text>{result.unjudged}</Text> : null}
        {result.moreText ? <Text>{result.moreText}</Text> : null}
        <Text>{result.disclaimer}</Text>
      </SectionMessage>
      <Text>
        {`${result.kind === "named" || result.kind === "original" ? "Matched" : "Closest"} version: ${result.version}${
          result.versionSaved ? `, saved ${result.versionSaved}` : ""
        }.`}
      </Text>
    </Stack>
  );
}

/** Author only (#43): every copy handed out, every viewer, every saved trace, and Delete everything. */
function LogPanel({ onDeleted }: { onDeleted: () => void }) {
  const [log, setLog] = useState<LogView | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke("getLog")
      .then((result) => setLog(result as LogView))
      .catch(() => setLog({ ok: false, reason: "Could not load the log." }));
  }, []);

  const runDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("deleteEverything", { confirm: true })) as { ok: true } | { ok: false; reason: string };
      if (result.ok) onDeleted();
      else setError(result.reason);
    } catch {
      setError("Could not delete. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!log) return <Spinner label="Loading the log" />;
  if (!log.ok) {
    return (
      <SectionMessage appearance="error">
        <Text>{log.reason}</Text>
      </SectionMessage>
    );
  }
  return (
    <Stack space="space.100">
      <SectionMessage appearance="information">
        <Text>{log.retention}</Text>
      </SectionMessage>

      <Heading as="h4">{`Label copies handed out (${log.copies.length})`}</Heading>
      {log.copies.length === 0 ? (
        <Text>No label copies yet.</Text>
      ) : (
        log.copies.map((c) => (
          <Text key={`${c.version}:${c.label}`}>{`${c.label} (version ${c.version}): ${c.handedOut.join("; ")}`}</Text>
        ))
      )}

      <Heading as="h4">{`Viewers (${log.viewers.length})`}</Heading>
      {log.viewers.length === 0 ? (
        <Text>Nobody has seen a copy yet.</Text>
      ) : (
        log.viewers.map((v) => (
          <Text key={`${v.accountId}@${v.version}`}>{`${v.accountId}: version ${v.version}, last seen ${v.lastSeen}`}</Text>
        ))
      )}

      <Heading as="h4">{`Saved traces (${log.traces.length})`}</Heading>
      {log.traces.length === 0 ? (
        <Text>No traces yet.</Text>
      ) : (
        log.traces.map((t, i) => (
          <Text key={i}>{`${t.time}: checked against ${t.copiesChecked} ${t.copiesChecked === 1 ? "copy" : "copies"}`}</Text>
        ))
      )}

      <Heading as="h4">Delete everything</Heading>
      {!confirming ? (
        <Button appearance="danger" onClick={() => setConfirming(true)} isDisabled={busy}>
          Delete everything
        </Button>
      ) : (
        <Stack space="space.100">
          <SectionMessage appearance="warning">
            <Text>
              This deletes the text, the keys of every version, all label copies, the viewing records and the saved
              traces. After that, no copy of any version can be traced. It cannot be undone.
            </Text>
          </SectionMessage>
          <Button appearance="danger" onClick={runDelete} isDisabled={busy}>
            Yes, delete everything
          </Button>
          <Button appearance="subtle" onClick={() => setConfirming(false)} isDisabled={busy}>
            Cancel
          </Button>
        </Stack>
      )}
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

function App() {
  const [view, setView] = useState<View | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setFailed(false);
    invoke("getView")
      .then((result) => setView(result as View))
      .catch(() => setFailed(true));
  };

  useEffect(load, []);

  if (failed) return <Text>This section could not be loaded.</Text>;
  if (!view) return <Spinner label="Loading section" />;

  switch (view.state) {
    case "anonymous":
      return <Text>Sign in to view this section.</Text>;
    case "wrong-page":
      return <Text>This section belongs to another page.</Text>;
    case "unavailable":
      return <Text>This section could not be loaded.</Text>;
    case "off":
      // A switch is off (#45): a plain message, no text.
      return <Text>{view.message}</Text>;
    case "empty":
      return view.deletedAt ? (
        <Stack space="space.100">
          <SectionMessage appearance="information">
            <Text>{`You deleted everything in this section on ${view.deletedAt}. Paste a text to protect it again.`}</Text>
          </SectionMessage>
          <ProtectForm onSaved={load} />
        </Stack>
      ) : (
        <ProtectForm onSaved={load} />
      );
    case "author":
      return <AuthorView original={view.original} onSaved={load} />;
    case "viewer":
      return (
        <Stack space="space.100">
          {/* The banner is outside the marked text, and has no close button: it is always shown. */}
          <SectionMessage appearance="information">
            <Text>{view.banner}</Text>
          </SectionMessage>
          <Paragraphs text={view.copy} />
        </Stack>
      );
  }
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
