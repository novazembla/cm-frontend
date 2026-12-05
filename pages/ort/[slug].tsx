import type { ReactElement } from "react";
import type { LocationPageProps, StaticPageProps } from "~/types/props";
import { serverSideTranslations } from "next-i18next/pages/serverSideTranslations";
import type { GetStaticPaths, GetStaticProps } from "next";
import {
  ModuleLocationGetStaticProps,
  ModuleLocationGetStaticPaths,
  ModuleComponentLocation,
} from "~/components/modules/location";
import { useRouter } from "next/router";
import LayoutFull from "~/components/app/LayoutFull";

const Location = ({
  location,
  ...props
}: StaticPageProps<LocationPageProps>) => {
  const router = useRouter();
  return (
    <ModuleComponentLocation
      key={`kp-${router.asPath}`}
      location={location}
      {...props}
    />
  );
};

export const getStaticPaths: GetStaticPaths = async (context) => {
  return ModuleLocationGetStaticPaths(context);
};

export const getStaticProps: GetStaticProps = async (context) => {
  const {
    // params,
    locale,
  } = context;

  const out = await ModuleLocationGetStaticProps(context);

  return {
    ...out,
    props: {
      ...(await serverSideTranslations(locale ?? "en")),
      ...("props" in out ? out.props : {}),
    },
  };
};

Location.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};
export default Location;
