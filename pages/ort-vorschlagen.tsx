import { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { GetStaticProps } from "next";

import LayoutFull from "~/components/app/LayoutFull";
import { ModuleComponentSuggestLocation } from "~/components/modules/suggest-location";
import { useRouter } from "next/router";

const SuggestLocation = ({ page }: { page: any }) => {
  const router = useRouter()
  return <ModuleComponentSuggestLocation key={`kpv-${router.asPath}`}  />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);

SuggestLocation.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default SuggestLocation;
