import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

export default createJestConfig({
  testEnvironment: "node",
  roots: ["<rootDir>/src", "<rootDir>/tests/unit"],
  testMatch: ["<rootDir>/tests/unit/**/*.test.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  setupFilesAfterEnv: ["<rootDir>/tests/unit/setup.ts"],
  resetMocks: true,
  restoreMocks: true,
  coverageProvider: "v8",
  collectCoverageFrom: [
    "src/lib/archive-{authorization,code,version}.ts",
    "src/lib/{auth,json-body,password,rateLimit,session,sessionUser,upload-receipt,utils}.ts",
    "src/lib/password-policy.mjs",
    "src/lib/sessionSecret.cjs",
  ],
});
