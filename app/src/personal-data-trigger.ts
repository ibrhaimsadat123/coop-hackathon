import { privacy } from "@forge/api";
import { store } from "./resolvers/index";
import { reportAndErase } from "./personal-data";

export async function personalData(): Promise<void> {
  const { reported, closed } = await reportAndErase(store, privacy.reportPersonalData);
  console.log("Accounts reported:", reported, "closed:", closed);
}
