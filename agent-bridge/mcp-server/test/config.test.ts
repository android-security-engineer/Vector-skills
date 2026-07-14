import { describe, test, expect } from "vitest";
import { loadConfig, ENV_KEYS } from "../src/config.js";

describe("loadConfig", () => {
  test("happy path — 显式设置全部环境变量", () => {
    const cfg = loadConfig({
      [ENV_KEYS.adbPath]: "/usr/local/bin/adb",
      [ENV_KEYS.serial]: "emulator-5554",
      [ENV_KEYS.cliPath]: "/data/local/tmp/vector-cli",
    });
    expect(cfg.adbPath).toBe("/usr/local/bin/adb");
    expect(cfg.serial).toBe("emulator-5554");
    expect(cfg.cliPath).toBe("/data/local/tmp/vector-cli");
  });

  test("edge case — 空环境变量走默认值", () => {
    const cfg = loadConfig({});
    expect(cfg.adbPath).toBe("adb");
    expect(cfg.serial).toBeUndefined();
    expect(cfg.cliPath).toBe("vector-cli");
  });

  test("edge case — 空白字符串视为未设置（serial 归 undefined）", () => {
    const cfg = loadConfig({
      [ENV_KEYS.serial]: "   ",
      [ENV_KEYS.adbPath]: "  ",
    });
    expect(cfg.serial).toBeUndefined();
    expect(cfg.adbPath).toBe("adb"); // 空白回退默认
  });
});
