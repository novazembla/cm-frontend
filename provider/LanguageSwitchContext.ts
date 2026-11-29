import {
  createContext,
  useContext,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/router";

import { splitAsPath, type DetailPageKind } from "~/utils/detailPath";

export type LanguageSwitchPage = {
  /** The path (router.asPath without query and hash) the page was registered for. */
  forPath: string;
  kind: DetailPageKind;
  slug: { de: string; en: string };
  /** A tour stop's number; 0 is the introduction; absent is the tour page itself. */
  stop?: number;
};

export type LanguageSwitchStore = {
  get: () => LanguageSwitchPage | null;
  set: (page: LanguageSwitchPage) => void;
  /** Clears the entry only while `page` is still the current one. */
  clear: (page: LanguageSwitchPage) => void;
  subscribe: (listener: () => void) => () => void;
};

export const createLanguageSwitchStore = (): LanguageSwitchStore => {
  let current: LanguageSwitchPage | null = null;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    get: () => current,
    set: (page) => {
      current = page;
      notify();
    },
    clear: (page) => {
      if (current !== page) return;
      current = null;
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export const LanguageSwitchContext = createContext<LanguageSwitchStore | null>(
  null
);

export const useLanguageSwitchContext = () => useContext(LanguageSwitchContext);

/** A detail module names the page it shows; the entry is removed when the module unmounts or the page changes. */
export const useLanguageSwitchPage = (
  kind: DetailPageKind,
  slug: { de?: string | null; en?: string | null } | null | undefined,
  stop?: number
) => {
  const store = useLanguageSwitchContext();
  const { path } = splitAsPath(useRouter().asPath);
  const de = slug?.de ?? "";
  const en = slug?.en ?? "";

  useLayoutEffect(() => {
    if (!store || (!de.trim() && !en.trim())) return;
    const page: LanguageSwitchPage = {
      forPath: path,
      kind,
      slug: { de, en },
      stop,
    };
    store.set(page);
    return () => store.clear(page);
  }, [store, path, kind, de, en, stop]);
};

const noopSubscribe = () => () => undefined;

/** The switch reads the entry; null without a provider or when nothing is registered. */
export const useLanguageSwitchEntry = (): LanguageSwitchPage | null => {
  const store = useLanguageSwitchContext();
  return useSyncExternalStore(
    store?.subscribe ?? noopSubscribe,
    () => store?.get() ?? null,
    () => null
  );
};
