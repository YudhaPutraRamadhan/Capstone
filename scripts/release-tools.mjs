import { packageRelease, verifyRelease, smokeTest } from "./lib/release-artifact.mjs";
try {
  const [command, target, ...options] = process.argv.slice(2);
  const expected = options.includes("--expected") ? options[options.indexOf("--expected") + 1] : "";
  const result = command === "package" ? await packageRelease(target, { development: options.includes("--development") })
    : command === "verify" ? await verifyRelease(target, { allowDevelopment: options.includes("--allow-development"), expected })
    : command === "smoke" ? await smokeTest(target) : (() => { throw new Error("Gunakan package <out>, verify <paket>, smoke <origin>."); })();
  process.stdout.write(JSON.stringify(result) + "\n");
} catch (error) { process.stderr.write(error.message + "\n"); process.exitCode = 1; }
