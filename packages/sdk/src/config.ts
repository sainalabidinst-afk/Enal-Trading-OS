export interface Env {
  BFF_URL: string;
}

export const defaultEnv: Env = {
  BFF_URL: typeof globalThis !== "undefined" && typeof (globalThis as any).window !== "undefined" ? "" : "http://localhost:3000",
};
