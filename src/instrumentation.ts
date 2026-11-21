import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    (await import("./lib/structured-log.cjs")).installConsoleLogger();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (_error, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logEvent } = await import("./lib/structured-log.cjs");
    logEvent("error", "request_failed", { route: context.routePath, method: request.method });
  }
};
