import type { ReactElement } from "react";
import type { TourPageProps, StaticPageProps } from "~/types/props";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import type { GetStaticPaths, GetStaticProps } from "next";
import {
  ModuleTourGetStaticProps,
  ModuleTourGetStaticPaths,
  ModuleComponentTour,
} from "~/components/modules/tour";
import LayoutFull from "~/components/app/LayoutFull";

const Tour = (props: StaticPageProps<TourPageProps>) => {
  return <ModuleComponentTour {...props} />;
};

export const getStaticPaths: GetStaticPaths = async (context) => {
  return ModuleTourGetStaticPaths(context);
};

export const getStaticProps: GetStaticProps = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const out = await ModuleTourGetStaticProps(context);

  return {
    ...out,
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...("props" in out ? out.props : {}),
    },
  };
};

Tour.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};

export default Tour;
