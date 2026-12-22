import { create } from "zustand";

export interface PuterUser {
  uuid: string;
  username: string;
}
export interface FSItem {
  id: string;
  name: string;
  path: string;
  is_dir: boolean;
}
export interface PuterApi {
  auth: {
    getUser: () => Promise<PuterUser>;
    isSignedIn: () => boolean | Promise<boolean>;
    signIn: () => Promise<unknown>;
    signOut: () => unknown;
  };
  fs: {
    read: (path: string) => Promise<Blob>;
    upload: (files: File[] | Blob[]) => Promise<FSItem>;
    delete: (path: string) => Promise<void>;
  };
  ai: {
    chat: (
      messages: { role: string; content: string }[],
      options: { model?: string; max_tokens?: number; normalize?: boolean }
    ) => Promise<{
      message?: { content?: string | { type?: string; text?: string }[] };
      finish_reason?: string;
    }>;
    img2txt: (image: File | Blob) => Promise<string>;
  };
  kv: {
    get: (key: string) => Promise<unknown>;
    set: (key: string, value: string) => Promise<boolean>;
    del: (key: string) => Promise<boolean>;
    list: (
      pattern: string,
      returnValues: true
    ) => Promise<{ key: string; value: unknown }[]>;
  };
}

declare global {
  interface Window {
    puter?: PuterApi;
  }
}

export function puter(): PuterApi {
  if (typeof window === "undefined" || !window.puter)
    throw new Error("The storage service hasn't loaded. Refresh the page.");
  return window.puter;
}

/** Puter rejects with plain objects as often as with Errors. */
export function errorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  const e = err as { message?: unknown; error?: { message?: unknown } | string } | null;
  const m =
    e?.message ?? (typeof e?.error === "string" ? e.error : e?.error?.message);
  return typeof m === "string" && m ? m : "Something went wrong. Please try again.";
}

interface AuthStore {
  status: "loading" | "signed-in" | "signed-out" | "unavailable";
  user: PuterUser | null;
  error: string | null;
  init: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuth = create<AuthStore>((set) => {
  let started = false;
  const refresh = async () => {
    try {
      if (await puter().auth.isSignedIn())
        set({ status: "signed-in", user: await puter().auth.getUser() });
      else set({ status: "signed-out", user: null });
    } catch (err) {
      set({ status: "signed-out", user: null, error: errorMessage(err) });
    }
  };
  return {
    status: "loading",
    user: null,
    error: null,
    init: () => {
      if (started) return;
      started = true;
      const begin = Date.now();
      const poll = () => {
        if (window.puter) void refresh();
        else if (Date.now() - begin > 10_000) set({ status: "unavailable" });
        else setTimeout(poll, 100);
      };
      poll();
    },
    signIn: async () => {
      set({ error: null });
      try {
        await puter().auth.signIn();
        await refresh();
      } catch (err) {
        set({ error: errorMessage(err) });
      }
    },
    signOut: async () => {
      try {
        await puter().auth.signOut();
      } finally {
        set({ status: "signed-out", user: null });
      }
    },
  };
});
