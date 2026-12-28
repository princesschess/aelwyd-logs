import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./themes.css";
import "./styles.css";
import App from "./App";
import { addMany, getState, initStore, updateSettings } from "./lib/store";
import { persistence } from "./lib/persist";
import { sampleRecords } from "./lib/seed";
import { today } from "./lib/dates";
import { go, type Route } from "./lib/ui";
import type { Appearance, ThemeId } from "./lib/schema";

initStore().then(() => {
  // Browser-preview helpers (ignored in the Mac app): ?sample&theme=cozy&mode=dark&page=space&tab=inventory
  if (persistence.kind !== "browser") return;
  const q = new URLSearchParams(location.search);
  if (q.has("sample") && !getState().data.records.some((r) => r.id === "item_furnace")) addMany(sampleRecords(today()));
  const mode = q.get("mode") as Appearance | null;
  const theme = q.get("theme") as ThemeId | null;
  if (mode || theme) updateSettings({ ...(mode ? { appearance: mode } : {}), ...(theme ? { lightTheme: theme, darkTheme: theme } : {}) });
  const page = q.get("page");
  if (page === "space") go({ page: "space", areaId: q.get("area") || "area_home", tab: q.get("tab") || undefined, roomId: q.get("room") || undefined });
  else if (page) go({ page } as Route);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
