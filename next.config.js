const { i18n } = require("./next-i18next.config");
const withImages = require("next-images");
const execSync = require("child_process").execSync;

const domain = new URL(process.env.NEXT_PUBLIC_API_URL);

const domains = ["localhost"];
if (domain.host.split(":")[0] !== "localhost")
  domains.push(domain.host.split(":")[0]);

const lastCommitCommand = "git rev-parse HEAD";

// Coverage build of the test rig only: server source maps on, and no minification, so that coverage maps back to
// the repo's files. Without the variable the configuration below is the same as ever.
const coverageBuild = process.env.CM_COVERAGE_BUILD === "1";

console.log(
  `Initializing next.js with build id ${execSync(lastCommitCommand)
    .toString()
    .trim()}`
);

const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});

module.exports = withBundleAnalyzer(
  withImages({
    async generateBuildId() {
      return execSync(lastCommitCommand).toString().trim();
    },
    distDir: process.env.NEXT_DIST_DIR || ".next",
    i18n,
    images: {
      domains,
    },
    productionBrowserSourceMaps: true,
    experimental: {
      scrollRestoration: true,
      optimizePackageImports: ["@chakra-ui/react"],
      ...(coverageBuild ? { serverSourceMaps: true, serverMinification: false } : {}),
    },

    async rewrites() {
      return [ 
        {
          source: '/sitemap.xml',
          destination: '/api/sitemap/sitemap_index.xml',
        },
        {
          source: '/:file(sitemap(?:[-_].+)?\\.xml)',
          destination: '/api/sitemap/:file',
        },
        {
          source: '/sitemap/:file(sitemap(?:[-_].+)?\\.xml)',
          destination: '/api/sitemap/:file',
        }
      ]
    },

    async headers() {
      return [
        {
          // matching all API routes
          source: "/:path*",
          headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
        },
      ];
    },

    webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
      // config.infrastructureLogging = {
      //   appendOnly: true,
      //   level: "verbose",
      // };
      // config.module.rules.push(
      //   {
      //     test: /\.svg$/,
      //     issuer: {
      //       and: [/\.(js|ts)x?$/]
      //     },
      //     use: ['@svgr/webpack'],
      //   }
      // );
      if (coverageBuild && !dev) config.optimization.minimize = false;
      return config;
    },
  })
);
