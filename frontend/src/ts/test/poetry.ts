import { Section } from "../utils/json-data";

// Offline edition: poetrydb.org needs the internet.
export async function getPoem(): Promise<Section | false> {
  return false;
}
