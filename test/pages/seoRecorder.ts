// A stand-in for `next-head-seo`: the head is not part of the jsdom document, so the props each page hands to it are recorded.
//   vi.mock("next-head-seo", async () => (await import("../pages/seoRecorder")).seoModule);
export const seoProps: Record<string, any>[] = [];

export const lastSeo = () => seoProps[seoProps.length - 1];

export const seoModule = {
  default: (props: Record<string, any>) => {
    seoProps.push(props);
    return null;
  },
};
