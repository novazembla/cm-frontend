import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import type { GetStaticProps } from "next";
import LayoutFull from "~/components/app/LayoutFull";
import { ModuleComponentLocationEmbedCode } from "~/components/modules/locationEmbedCodeSelect";

const Locations = () => {
  return <ModuleComponentLocationEmbedCode />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);
Locations.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Locations;
