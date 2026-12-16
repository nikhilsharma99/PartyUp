const config = {
  testDir: "./e2e",
  workers: 1,
  globalSetup: "./qa-server.mjs",
  use: {
    channel: process.env.CHROME_CHANNEL || undefined,
    baseURL: "http://127.0.0.1:3226",
  },
};
export default config;
