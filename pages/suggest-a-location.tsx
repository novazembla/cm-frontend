import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import type { GetStaticProps } from "next";

import LayoutFull from "~/components/app/LayoutFull";
import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";

const SuggestLocation = () => {
  return <ModuleComponentSuggestLocation />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);

SuggestLocation.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default SuggestLocation;
