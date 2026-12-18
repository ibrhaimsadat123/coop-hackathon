Run it: `npm install`, then `npm run dev` and open http://localhost:5177 (the "Demo data" menu fills the paste area with real demo inputs; the dev server runs the real decoder from the app's copy, `../vendor/decoder`).
Check it: `npm test` (the state mapping plus all demo scenarios through the real dev-server middleware) and `npm run build` (typecheck and production build).

In the app (#46): the Trace tab shows this screen through a UI Kit Frame (resource `trace-screen` in `../manifest.yml`, path `trace-screen-ui/dist`). Build it before `forge deploy`: `npm ci` then `npm run build` in this folder. The Forge build calls the app's `trace` resolver and leaves out the Controls section, whose switches and Delete everything only change this screen's state.
