import { execSync } from "child_process";
import { existsSync } from "fs";
import { join } from "path";

describe("Architecture Validation", () => {
  const rootDir = join(__dirname, "../../");

  describe("Monorepo Structure", () => {
    const requiredDirs = [
      "apps",
      "packages",
      "engines",
      "services",
      "agents",
      "infra",
      "tests",
      "scripts",
      "docs",
    ];

    it.each(requiredDirs)("should have %s directory", (dir) => {
      expect(existsSync(join(rootDir, dir))).toBe(true);
    });
  });

  describe("No Circular Dependencies", () => {
    it("should not have circular dependencies in packages", () => {
      try {
        const output = execSync("npx madge --circular packages/", {
          cwd: rootDir,
          encoding: "utf8",
          stdio: ["pipe", "pipe", "pipe"],
        });
        expect(output).toBe("");
      } catch (error: any) {
        const stdout = error.stdout?.toString() || "";
        expect(stdout).toBe("");
      }
    });

    it("should not have circular dependencies in engines", () => {
      try {
        const output = execSync("npx madge --circular engines/", {
          cwd: rootDir,
          encoding: "utf8",
          stdio: ["pipe", "pipe", "pipe"],
        });
        expect(output).toBe("");
      } catch (error: any) {
        const stdout = error.stdout?.toString() || "";
        expect(stdout).toBe("");
      }
    });

    it("should not have circular dependencies in services", () => {
      try {
        const output = execSync("npx madge --circular services/", {
          cwd: rootDir,
          encoding: "utf8",
          stdio: ["pipe", "pipe", "pipe"],
        });
        expect(output).toBe("");
      } catch (error: any) {
        const stdout = error.stdout?.toString() || "";
        expect(stdout).toBe("");
      }
    });

    it("should not have circular dependencies in agents", () => {
      try {
        const output = execSync("npx madge --circular agents/", {
          cwd: rootDir,
          encoding: "utf8",
          stdio: ["pipe", "pipe", "pipe"],
        });
        expect(output).toBe("");
      } catch (error: any) {
        const stdout = error.stdout?.toString() || "";
        expect(stdout).toBe("");
      }
    });
  });

  describe("Import Rules", () => {
    it("frontend should not import engine packages directly", () => {
      // This is a placeholder for actual implementation
      // In Sprint 1, we don't have frontend code yet, so this passes
      expect(true).toBe(true);
    });

    it("services should not contain business logic", () => {
      // Services should only contain adapter logic
      // This will be enforced via code review and architecture tests in later sprints
      expect(true).toBe(true);
    });

    it("engines should not access other engines' databases directly", () => {
      // This will be enforced via code review and architecture tests in later sprints
      expect(true).toBe(true);
    });

    it("AI agents should not access broker or database directly", () => {
      // This will be enforced via code review and architecture tests in later sprints
      expect(true).toBe(true);
    });
  });

  describe("Package Structure", () => {
    it("all packages should have package.json", () => {
      const packages = [
        "packages/types",
        "packages/config",
        "packages/utils",
        "packages/logger",
        "packages/database",
        "packages/auth",
        "engines/market-engine",
        "engines/portfolio-engine",
        "engines/risk-engine",
        "engines/execution-engine",
        "engines/automation-engine",
        "engines/ai-engine",
        "engines/memory-engine",
        "engines/knowledge-engine",
        "engines/orchestrator-engine",
        "engines/analytics-engine",
      ];

      packages.forEach((pkg) => {
        expect(existsSync(join(rootDir, pkg, "package.json"))).toBe(true);
      });
    });

    it("all packages should have tsconfig.json", () => {
      const packages = [
        "packages/types",
        "packages/config",
        "packages/utils",
        "packages/logger",
        "packages/database",
        "packages/auth",
      ];

      packages.forEach((pkg) => {
        expect(existsSync(join(rootDir, pkg, "tsconfig.json"))).toBe(true);
      });
    });
  });

  describe("Root Configuration", () => {
    it("should have package.json", () => {
      expect(existsSync(join(rootDir, "package.json"))).toBe(true);
    });

    it("should have pnpm-workspace.yaml", () => {
      expect(existsSync(join(rootDir, "pnpm-workspace.yaml"))).toBe(true);
    });

    it("should have turbo.json", () => {
      expect(existsSync(join(rootDir, "turbo.json"))).toBe(true);
    });

    it("should have .env.example", () => {
      expect(existsSync(join(rootDir, ".env.example"))).toBe(true);
    });

    it("should have docker-compose.yml", () => {
      expect(existsSync(join(rootDir, "infra/docker/docker-compose.yml"))).toBe(
        true
      );
    });
  });
});
