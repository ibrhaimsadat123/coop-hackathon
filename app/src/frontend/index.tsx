import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Button,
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
} from "@forge/react";
import { invoke } from "@forge/bridge";
import type { Check, View } from "../logic";
import type { CheckResult, LabelResponse, TraceResponse, TraceView } from "../blocks";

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
  onSaved,
  onCancel,
}: {
  initialText?: string;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initialText ?? "");
  const [audience, setAudience] = useState(DEFAULT_AUDIENCE);
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Any change to the input makes the last check stale, so Protect is hidden until the next check.
  const edit = (update: () => void) => {
    update();
    setCheck(null);
    setError(null);
  };

  const runCheck = async () => {
    setBusy(true);
    setError(null);
    try {
      setCheck((await invoke("checkText", { text, expectedAudience: audience })) as CheckResult);
    } catch {
      setError("Could not check the text. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const runProtect = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("protectBlock", { text, expectedAudience: audience })) as Check;
      if (result.ok) onSaved();
      else setError(result.reason);
    } catch {
      setError("Could not protect the section. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack space="space.100">
      <Text>
        Paste the text to protect with Ctrl+V. Do not type it. Each viewer will see their own reworded copy.
      </Text>
      <Label labelFor="protect-text">Text to protect</Label>
      <TextArea id="protect-text" value={text} onChange={(e) => edit(() => setText(e.target.value))} isDisabled={busy} />
      <Label labelFor="protect-audience">Expected readers</Label>
      <Textfield
        id="protect-audience"
        type="number"
        value={audience}
        onChange={(e) => edit(() => setAudience(e.target.value))}
        isDisabled={busy}
      />
      <Button onClick={runCheck} isDisabled={busy || text.trim() === ""}>
        Check this text
      </Button>

      {check && !check.ok && (
        <SectionMessage appearance="error">
          <Text>This text cannot be protected. {check.reason}</Text>
        </SectionMessage>
      )}

      {check && check.ok && (
        <Stack space="space.100">
          <SectionMessage appearance={check.level === "warn" ? "warning" : "success"}>
            <Text>{check.meter}</Text>
            {check.warning ? <Text>{check.warning}</Text> : null}
          </SectionMessage>
          <Text>{`${check.slots.length} swap spots. Each copy uses one wording or the other at each spot:`}</Text>
          <Stack space="space.050">
            {check.slots.map((s) => (
              <Text key={s.id}>{`${s.forms[0]} / ${s.forms[1]} (${s.family}): "${s.context}"`}</Text>
            ))}
          </Stack>
          <Button appearance="primary" onClick={runProtect} isDisabled={busy}>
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

function AuthorView({ original, onSaved }: { original: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <ProtectForm
        initialText={original}
        onSaved={() => {
          setEditing(false);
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
      </TabList>
      <TabPanel>
        <Stack space="space.100">
          <SectionMessage appearance="information">
            <Text>You are the author. Others see their own copy.</Text>
          </SectionMessage>
          <Paragraphs text={original} />
          <Button onClick={() => setEditing(true)}>Change the text</Button>
        </Stack>
      </TabPanel>
      <TabPanel>
        <LabelPanel />
      </TabPanel>
      <TabPanel>
        <TracePanel />
      </TabPanel>
    </Tabs>
  );
}

/** Author only: make a marked copy for a label, such as "Board pack", to paste somewhere else. */
function LabelPanel() {
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<LabelResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResponse(null);
    try {
      setResponse((await invoke("issueLabel", { label })) as LabelResponse);
    } catch {
      setError("Could not make the copy. Try again.");
    } finally {
      setBusy(false);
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
          <Label labelFor="label-copy">{`Copy for "${response.label}". Select all and copy it.`}</Label>
          <TextArea id="label-copy" value={response.copy} isReadOnly />
        </Stack>
      )}
    </Stack>
  );
}

/** Author only: paste a leaked text and see whose copy it is. Shows the decoder's strings as they are. */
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
        <Text>{result.evidence}</Text>
        {result.gap ? <Text>{result.gap}</Text> : null}
        {result.moreText ? <Text>{result.moreText}</Text> : null}
        <Text>{result.disclaimer}</Text>
      </SectionMessage>
      <Text>
        {`${result.kind === "named" ? "Matched" : "Closest"} version: ${result.version}${
          result.versionSaved ? `, saved ${result.versionSaved}` : ""
        }.`}
      </Text>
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
    case "empty":
      return <ProtectForm onSaved={load} />;
    case "author":
      return <AuthorView original={view.original} onSaved={load} />;
    case "viewer":
      return (
        <Stack space="space.100">
          <Paragraphs text={view.copy} />
          <Text>{view.notice}</Text>
        </Stack>
      );
  }
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
