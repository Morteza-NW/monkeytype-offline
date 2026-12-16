import { Plugin } from "vite";
import { EnvConfig } from "virtual:env-config";

const virtualModuleId = "virtual:env-config";
const resolvedVirtualModuleId = `\0${virtualModuleId}`;

function fallback(value: string | undefined | null, fallback: string): string {
  if (value === null || value === undefined || value === "") return fallback;
  return value;
}

export function envConfig(options: {
  isDevelopment: boolean;
  clientVersion: string;
  env: Record<string, string>;
}): Plugin {
  return {
    name: "virtual-env-config",
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId;
      return undefined;
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        // The offline edition always talks to its own local server, which
        // serves both the SPA and the API from the same origin.
        const devConfig: EnvConfig = {
          isDevelopment: true,
          backendUrl: fallback(options.env["BACKEND_URL"], "/api"),
          clientVersion: options.clientVersion,
          recaptchaSiteKey: "",
          quickLoginEmail: undefined,
          quickLoginPassword: undefined,
        };

        const prodConfig: EnvConfig = {
          isDevelopment: false,
          backendUrl: fallback(options.env["BACKEND_URL"], "/api"),
          recaptchaSiteKey: "",
          quickLoginEmail: undefined,
          quickLoginPassword: undefined,
          clientVersion: options.clientVersion,
        };

        const envConfig = options.isDevelopment ? devConfig : prodConfig;
        return `
          export const envConfig = ${JSON.stringify(envConfig)};
        `;
      }
      return undefined;
    },
  };
}
