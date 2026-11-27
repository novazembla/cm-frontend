import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";

import { settingsQuery } from "~/graphql";

import { queryForBuild } from "./queryForBuild";

/**
 * The `getStaticProps` result of a page that needs only the settings: the
 * settings, the translations and `revalidate` next to `props` (Next.js ignores
 * it inside `props`). `extraProps` are page props added to the result.
 */
export async function settingsStaticProps(
  locale: string | undefined,
  extraProps: Record<string, unknown> = {}
) {
  const data = await queryForBuild({ query: settingsQuery });

  return {
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...extraProps,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 300,
  };
}
