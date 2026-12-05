import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentEvents } from "~/components/modules/events";
import type { GetStaticProps, GetStaticPaths } from "next";
import LayoutFull from "~/components/app/LayoutFull";

const Events = ({ ...props }) => {
  return <ModuleComponentEvents {...props} />;
};

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale, {
    filter: context?.params?.filter ?? "",
  });

Events.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};

export default Events;
