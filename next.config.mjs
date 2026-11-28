import { execSync } from "node:child_process";
import nextI18nextConfig from "./next-i18next.config.js";

const { i18n } = nextI18nextConfig;

const lastCommitCommand = "git rev-parse HEAD";

// Coverage build of the test rig only: server source maps on, and no minification, so that coverage maps back to
// the repo's files. Without the variable the configuration below is the same as ever.
const coverageBuild = process.env.CM_COVERAGE_BUILD === "1";

console.log(
  `Initializing next.js with build id ${execSync(lastCommitCommand)
    .toString()
    .trim()}`
);

export default {
    async generateBuildId() {
      return execSync(lastCommitCommand).toString().trim();
    },
    distDir: process.env.NEXT_DIST_DIR || ".next",
    i18n,
    // Off: in development Next writes an AGENTS.md into the project root when it detects a coding agent.
    agentRules: false,
    productionBrowserSourceMaps: true,
    experimental: {
      scrollRestoration: true,
      optimizePackageImports: ["@chakra-ui/react"],
      // Off: Next asks the npm registry for security advisories during every build. Test builds must not reach the
      // network, and deploy builds made no such request before.
      agentUpgrade: false,
      ...(coverageBuild
        ? { serverSourceMaps: true, serverMinification: false, turbopackMinify: false }
        : {}),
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
};
