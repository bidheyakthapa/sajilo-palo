const nextConfig = {
  // The team works in copies of this project kept inside the main folder.
  // Naming the root stops Next.js from picking the outer folder by mistake.
  turbopack: { root: import.meta.dirname },
  // Stops `npm run dev` from adding an AGENTS.md file to the project.
  agentRules: false,
};

export default nextConfig;
