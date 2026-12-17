import React, { useEffect, useState } from "react";
import ForgeReconciler, { Heading, SectionMessage, Spinner, Stack, Text, Toggle } from "@forge/react";
import { invoke } from "@forge/bridge";
import type { SiteSwitchView } from "../switches";

// The Leak Tracer settings page in Confluence admin (#45): the site switch.
// The server decides whether this caller may change it. The browser only says on or off.

function Settings() {
  const [view, setView] = useState<SiteSwitchView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    invoke("getSiteSwitch")
      .then((result) => setView(result as SiteSwitchView))
      .catch(() => setView({ ok: false, reason: "The settings could not be loaded. Reload the page." }));
  }, []);

  const change = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const result = (await invoke("setSiteSwitch", { on })) as SiteSwitchView;
      if (result.ok) setView(result);
      else setError(result.reason);
    } catch {
      setError("The switch could not be changed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (!view) return <Spinner label="Loading settings" />;
  if (!view.ok) {
    return (
      <SectionMessage appearance="error">
        <Text>{view.reason}</Text>
      </SectionMessage>
    );
  }
  return (
    <Stack space="space.200">
      <Heading as="h2">Leak Tracer</Heading>
      <Text>
        Leak Tracer is off until a site admin turns it on here. After that, each section's author turns it on for their
        own section. Nothing is marked or recorded until both are on.
      </Text>
      <Toggle
        id="site-switch"
        label="Leak Tracer on for this site"
        isChecked={view.on}
        isDisabled={busy || !view.canChange}
        onChange={() => change(!view.on)}
      />
      <Text>{view.on ? "Leak Tracer is on for this site." : "Leak Tracer is off for this site."}</Text>
      {!view.canChange && <Text>Only a site admin can change this.</Text>}
      <Text>
        Turning it off pauses every protected section: readers see "This section is paused" and no text, and nothing new is
        marked or recorded. Copies, keys and records are kept, so turning it back on gives everyone the same copy as
        before.
      </Text>
      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <Settings />
  </React.StrictMode>,
);
