import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentLocationsEmbed } from "~/components/modules/locationsEmbed";
import type { GetStaticProps, GetStaticPaths } from "next";
import LayoutLight from "~/components/app/LayoutLight";

const Locations = ({ filter }: { filter: string }) => {
  return <ModuleComponentLocationsEmbed filter={filter} />;
};

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: [],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale, {
    filter: context?.params?.filter ?? "",
  });

Locations.getLayout = function getLayout(page: ReactElement) {
  return <LayoutLight>{page}</LayoutLight>;
};

export default Locations;
