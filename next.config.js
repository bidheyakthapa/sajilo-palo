// Phones open the website through APP_URL. While developing, Next.js gives its files only to
// localhost unless another address is named here, and then no button on the phone works.
const phoneAddress = process.env.APP_URL && new URL(process.env.APP_URL).hostname;

const nextConfig = {
  allowedDevOrigins: phoneAddress ? [phoneAddress] : [],
  // The team works in copies of this project kept inside the main folder.
  // Naming the root stops Next.js from picking the outer folder by mistake.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
