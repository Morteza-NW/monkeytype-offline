import type {
  AuthMethodInfo,
  AuthProvider,
  AuthUser,
} from "./types";

/**
 * The offline auth provider: a single local user that is always signed in.
 * No network, no accounts — all data lives in the local data file.
 */
const LOCAL_USER: AuthUser = {
  uid: "local",
  email: "local@monkeytype.local",
  emailVerified: true,
  methods: [{ id: "password", email: "local@monkeytype.local" }],
};

const methods: readonly AuthMethodInfo[] = [
  { id: "password", display: "Password", fa: { icon: "fa-lock" } },
];

export const localAuthProvider: AuthProvider = {
  methods,

  async init(onUserChange) {
    // report the signed in local user asynchronously, like a real provider
    // reporting its persisted session after boot
    queueMicrotask(() => {
      onUserChange(LOCAL_USER);
    });
  },

  getUser() {
    return LOCAL_USER;
  },

  async getToken() {
    return null;
  },

  async signIn() {
    return { user: LOCAL_USER, isNewUser: false };
  },

  async createUser() {
    return LOCAL_USER;
  },

  async deleteUser() {
    // the local user is recreated on next boot; nothing to delete here
  },

  async signOut() {
    // the local profile cannot be signed out
  },

  async reauthenticate() {
    // no-op: the local user is always "present"
  },

  async addMethod() {
    // no-op
  },

  async removeMethod() {
    // no-op
  },
};
