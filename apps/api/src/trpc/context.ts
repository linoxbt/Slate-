export interface ApiContext {
  // Reserved for auth/session in later slices. Read-only API needs none today.
}

export function createContext(): ApiContext {
  return {};
}
