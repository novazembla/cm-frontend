// A stand-in for `next-head-seo`: the head is not part of the jsdom document, so the props each page hands to it are recorded.
//   vi.mock("next-head-seo", async () => (await import("../pages/seoRecorder")).seoModule);
import type { ComponentProps } from "react";
import type HeadSeo from "next-head-seo";

type SeoProps = ComponentProps<typeof HeadSeo>;
export const seoProps: SeoProps[] = [];

export const lastSeo = () => seoProps[seoProps.length - 1];

export const seoModule = {
  default: (props: SeoProps) => {
    seoProps.push(props);
    return null;
  },
};
