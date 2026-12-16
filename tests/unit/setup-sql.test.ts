/** supabase/setup-all.sql must always match the migrations (it's what you paste into a new Supabase project). */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSetupSql } from "../../scripts/build-setup-sql.mjs";

describe("one-paste database setup file", () => {
  it("is up to date (if this fails, run: npm run db:setup-file)", () => {
    expect(fs.readFileSync("supabase/setup-all.sql", "utf8")).toBe(buildSetupSql());
  });
});
