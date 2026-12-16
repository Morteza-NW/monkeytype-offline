import * as ServerConfiguration from "./ape/server-configuration";
import { loadFromLocalStorage } from "./config/lifecycle";
import { startAuth } from "./auth/actions";
import { localAuthProvider } from "./auth/providers/local";
import { initConnection } from "./states/connection";
import { setAppReady, setVersion, getVersion } from "./states/core";
import { isDevEnvironment } from "./utils/env";

const APP_VERSION = "offline";

/** App startup work that doesn't touch the DOM: starts the config load and
 * auth, then waits for both before the app is ready. Call once, right after
 * render. */
export async function boot(): Promise<void> {
  initConnection();

  const configLoaded = loadFromLocalStorage();

  // the offline edition has no GitHub release feed: show the product version
  if (getVersion().text === "") {
    setVersion({ text: APP_VERSION, isNew: false });
  }

  const authStarted = startAuth(localAuthProvider);

  await configLoaded;
  await authStarted;

  setAppReady(true);

  void ServerConfiguration.sync();

  if (isDevEnvironment()) {
    void navigator.serviceWorker
      .getRegistrations()
      .then(function (registrations) {
        for (const registration of registrations) {
          void registration.unregister();
        }
      });
  }
}
