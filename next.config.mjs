/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // node:sqlite is a builtin, but keeping the DB module server-external stops
  // the bundler from trying to trace it into the client graph.
  serverExternalPackages: [],
};

export default nextConfig;
