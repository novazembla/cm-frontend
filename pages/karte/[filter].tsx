import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentLocations } from "~/components/modules/locations";
import type { GetStaticProps, GetStaticPaths } from "next";
import LayoutFull from "~/components/app/LayoutFull";

const Locations = ({ ...props }) => {
  return <ModuleComponentLocations type="listing" {...props} />;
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
  return <LayoutFull>{page}</LayoutFull>;
};
export default Locations;
