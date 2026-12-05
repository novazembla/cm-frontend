import type { ReactElement } from "react";
import { settingsStaticProps } from "~/services/staticProps";
import { ModuleComponentEvents } from "~/components/modules/events";
import type { GetStaticProps } from "next";
import LayoutFull from "~/components/app/LayoutFull";

const Events = ({ ...props }) => {
  return <ModuleComponentEvents {...props} />;
};

export const getStaticProps: GetStaticProps = async (context) =>
  settingsStaticProps(context.locale);

Events.getLayout = function getLayout(page: ReactElement) {
  return <LayoutFull>{page}</LayoutFull>;
};

export default Events;
