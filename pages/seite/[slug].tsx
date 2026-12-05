import type { ReactElement } from "react";
import type { ContentPageProps, StaticPageProps } from "~/types/props";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import type { GetStaticPaths, GetStaticProps } from "next";

import LayoutFull from "~/components/app/LayoutFull";
import {
  ModuleComponentPage,
  ModulePageGetStaticPaths,
  ModulePageGetStaticProps,
} from "~/components/modules/page";

const Page = ({ page, ...props }: StaticPageProps<ContentPageProps>) => {
  return <ModuleComponentPage page={page} {...props} />;
};

export const getStaticPaths: GetStaticPaths = async (context) => {
  return ModulePageGetStaticPaths(context);
};

export const getStaticProps: GetStaticProps = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const out = await ModulePageGetStaticProps(context);

  return {
    ...out,
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...("props" in out ? out.props : {}),
    },
  };
};
Page.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Page;
