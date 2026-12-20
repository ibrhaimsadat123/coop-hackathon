# Leak Tracer

A Forge app for Confluence. Each reader of a protected section sees a copy with slightly different
wording but the same meaning. If a passage leaks, the author pastes it in, and Leak Tracer says
which copy it came from, with the odds. It is a visible deterrent that viewers are told about:
it makes leaking risky, and catches the verbatim leak.

> The rest of this README (install, how to try it, what it claims, the kill-test numbers) is coming
> in #47.

## Privacy

Leak Tracer is off by default. Until a site admin turns it on for the site **and** an author turns it
on for their section, it marks nothing and records nothing.

### What viewers are told

Every marked section has a banner above it, which is always shown and can't be hidden:

> This copy is marked for you. Each reader sees slightly different wording, and this app records
> that your account viewed this version so a leak can be traced.

### What is stored

| What | Why | Kept for |
| --- | --- | --- |
| **Viewing records:** for each view, the viewer's Atlassian account ID, the section version and the time. Nothing else about the viewer: no name, email, IP address or device. | So a leaked copy can be matched to a reader. | 90 days after the view, then deleted automatically. |
| **Labels** the author types when issuing a copy to an outsider (for example "Board member 3"). | So a label copy can be traced. | Until "Delete everything". |
| **Saved traces:** trace id, time, the pasted text, and the account IDs and labels it was checked against. | So the author or the Rovo agent can look at a past trace again. | 90 days after the trace was saved, then deleted automatically. |
| **The section's original text and its secret key.** The key is kept in Forge's secret store. | Every copy is rebuilt from the key when needed. | Until "Delete everything". |

Names are never stored. They are looked up from the account ID at the moment the author's screen
shows them. Copies are never stored either; they are rebuilt from the key.

All of this is kept in the app's Forge storage, on Atlassian's platform. The app declares no outside
network access, so none of it is sent anywhere else.

### Who sees it

Only the section's author, in the section's Log tab and through the "Leak investigator" Rovo agent.
Every Rovo action refuses anyone who is not the author. Viewers see the banner and their own copy.
Site admins see the site switch.

### How to delete it

- **Automatically:** viewing records are deleted 90 days after the view, and saved traces 90 days
  after they were saved.
- **"Delete everything"** (author, Log tab): removes the keys of every version of the section, the
  original text, the labels, the viewing records and the saved traces. After that, no copy can be
  rebuilt or traced. There is no undo.
- **Closed accounts:** the app reports the account IDs it stores through Forge's personal data
  reporting. When Atlassian says an account is closed, the app deletes that account's viewing
  records and removes its ID from saved traces.
- **Turning it off:** if the site admin or the author switches Leak Tracer off, it stops marking
  and recording straight away.

### What it does not do

It does not watch what people do with the text, read their clipboard, or track them outside the
section. It only knows who was shown which copy. A trace result is labelled "evidence, not proof".
