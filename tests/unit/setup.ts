import { jest } from "@jest/globals";

// Register before test imports so the unit suite cannot connect to PostgreSQL.
jest.doMock("@/lib/db", () => ({ execute: jest.fn(), queryOne: jest.fn() }));
