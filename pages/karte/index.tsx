import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentLocations } from "~/components/modules/locations";
import type { GetStaticProps } from "next";
import LayoutFull from "~/components/app/LayoutFull";

const Locations = ({ ...props }) => {
  return <ModuleComponentLocations type="listing" {...props} />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);
Locations.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Locations;
