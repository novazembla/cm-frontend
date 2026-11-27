import { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { GetStaticProps } from "next";

import LayoutFull from "~/components/app/LayoutFull";
import { ModuleComponentSuggestEvent } from "~/components/modules/suggest-event";
import { useRouter } from "next/router";

const SuggestLocation = ({ page }: { page: any }) => {
  const router = useRouter()
  return <ModuleComponentSuggestEvent key={`kpv-${router.asPath}`}  />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);

SuggestLocation.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default SuggestLocation;
