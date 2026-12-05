import type { GetStaticPaths, GetStaticProps } from "next";
import type { ReactElement } from "react";
import type { EventPageProps, StaticPageProps } from "~/types/props";
import LayoutFull from "~/components/app/LayoutFull";

import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import {
  ModuleEventGetStaticProps,
  ModuleEventGetStaticPaths,
  ModuleComponentEvent,
} from "~/components/modules/event";

const Event = ({ event, ...props }: StaticPageProps<EventPageProps>) => {
  return <ModuleComponentEvent event={event} {...props} />;
};

export const getStaticPaths: GetStaticPaths = async (context) => {
  return ModuleEventGetStaticPaths(context);
};

export const getStaticProps: GetStaticProps = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const out = await ModuleEventGetStaticProps(context);

  return {
    ...out,
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...("props" in out ? out.props : {}),
    },
  };
};

Event.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};

export default Event;
