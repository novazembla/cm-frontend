import { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentLocations } from "~/components/modules/locations";
import { GetStaticProps } from "next";
import LayoutFull from "~/components/app/LayoutFull";
import { ModuleComponentLocationEmbedCode} from "~/components/modules/locationEmbedCodeSelect";

const Locations = ({ ...props }) => {
  return <ModuleComponentLocationEmbedCode {...props} />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);
Locations.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Locations;
