import { store } from "./resolvers/index";
import { purgeExpired } from "./retention";

export async function retention(): Promise<void> {
  const r = await purgeExpired(store, new Date());
  console.log("Saved traces deleted:", r.tracesDeleted);
  console.log("Viewing records deleted:", r.viewersDeleted);
}
