import { defineConfig, timeout } from "@trigger.dev/sdk/v3";
import { prismaExtension } from "@trigger.dev/build/extensions/prisma";

export default defineConfig({
  project: "proj_izkwicggjboegcmyhqcz",
  runtime: "node",
  logLevel: "log",
  // The max compute limit for a task - disabled to allow long-running browser workflows
  maxDuration: timeout.None, // No limit (was 300 seconds / 5 minutes)
  retries: {
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 10000,
      factor: 2,
      randomize: true,
    },
  },
  dirs: ["./src/trigger"],
  build: {
    extensions: [prismaExtension({ mode: "legacy", schema: "prisma/schema.prisma" })],
  },
});
