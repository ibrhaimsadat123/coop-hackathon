import React, { useEffect, useState } from "react";
import ForgeReconciler, { Button, Label, SectionMessage, Spinner, Stack, Text, TextArea } from "@forge/react";
import { invoke } from "@forge/bridge";
import type { Check, View } from "../logic";

// The browser sends nothing about who it is or which page it is on.
// The resolver decides, from Forge's own context, what this viewer gets.

function ProtectForm({ onSaved }: { onSaved: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      // No metadata is requested, so the response is the resolver's own return value.
      const result = (await invoke("saveBlock", { text })) as Check;
      if (result.ok) onSaved();
      else setError(result.reason);
    } catch {
      setError("Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack space="space.100">
      <Text>Type the text to protect. Each viewer will see their own copy.</Text>
      <Label labelFor="protect-text">Text to protect</Label>
      <TextArea
        id="protect-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        isDisabled={saving}
      />
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <Button appearance="primary" onClick={save} isDisabled={saving || text.trim() === ""}>
        Protect this section
      </Button>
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
      return (
        <Stack space="space.100">
          <SectionMessage appearance="information">
            <Text>You are the author. Others see their own copy.</Text>
          </SectionMessage>
          <Text>{view.original}</Text>
        </Stack>
      );
    case "viewer":
      return <Text>{view.copy}</Text>;
  }
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
