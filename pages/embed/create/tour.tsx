import type { ReactElement } from "react";
import type { ToursPageProps, StaticPageProps } from "~/types/props";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import { ModuleComponentToursEmbedCode } from "~/components/modules/toursEmbedCode";
import type { GetStaticProps } from "next";
import LayoutFull from "~/components/app/LayoutFull";
import { ModuleToursGetStaticProps } from "~/components/modules/tours";

const Tours = ({
  tours,
  totalCount,
  ...props
}: StaticPageProps<ToursPageProps>) => {
  return (
    <ModuleComponentToursEmbedCode
      tours={tours}
      totalCount={totalCount}
      {...props}
    />
  );
};

export const getStaticProps: GetStaticProps = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const out = await ModuleToursGetStaticProps(context);

  return {
    ...out,
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...("props" in out ? out.props : {}),
    },
  };
};
Tours.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Tours;
