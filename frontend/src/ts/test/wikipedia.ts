import { Language } from "@monkeytype/schemas/languages";
import { Section } from "../utils/json-data";

// Offline edition: Wikipedia needs the internet.
export async function getSection(_lang: Language): Promise<Section | false> {
  return false;
}
