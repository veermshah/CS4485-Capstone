import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ship the fallback evaluation results with the API route (see lib/server/remote-data.ts).
  outputFileTracingIncludes: {
    "/api/evaluation-results": ["./data/evaluation_results.csv"],
  },
};

export default nextConfig;
