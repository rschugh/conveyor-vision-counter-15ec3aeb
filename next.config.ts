import { createRequire as __felixCreateRequire } from "node:module";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  // Ship the source archive with the download route on serverless hosts.
  outputFileTracingIncludes: {
    "/conveyor-vision-source.zip": ["./assets/**"],
    "/conveyor-vision-source-v2.zip": ["./assets/**"],
    "/conveyor-vision-source-v3.zip": ["./assets/**"],
  },
};

const __felixNextConfig = nextConfig;
// felix:visual-edit: platform-managed dev-only hook; a no-op outside the Felix sandbox. Do not remove.
export default process.env.FELIX_VISUAL_EDIT_PLUGIN
  ? __felixCreateRequire(process.cwd() + "/")(process.env.FELIX_VISUAL_EDIT_PLUGIN)(__felixNextConfig)
  : __felixNextConfig;
