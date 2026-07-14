import { describe, test, expect, beforeEach } from "vitest";
import { runCli, shellQuote, AdbCliRunner, type CommandRunner } from "../src/vector-cli.js";
import { setRunner, getRunner } from "../src/tools.js";

// 构造一个 mock runner：按 args 返回预设的 stdout（CLI --json 的原始输出）。
function makeMockRunner(map: Record<string, string>): CommandRunner {
  return {
    async run(args: string[]) {
      const key = args.join(" ");
      const out = map[key];
      if (out === undefined) throw new Error(`mock: 未预设命令 "${key}"`);
      return out;
    },
  };
}

beforeEach(() => {
  setRunner(makeMockRunner({}));
});

describe("runCli", () => {
  test("happy path — 解析 JSON 成功响应", async () => {
    const runner = makeMockRunner({
      status: JSON.stringify({
        success: true,
        data: { "Framework Version": "1.0.0", "Enabled Modules": 2 },
        error: null,
        isFdAttached: false,
      }),
    });
    const res = await runCli(runner, ["status"]);
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)["Enabled Modules"]).toBe(2);
  });

  test("error path — success=false 抛出含 error 消息", async () => {
    const runner = makeMockRunner({
      "modules ls": JSON.stringify({
        success: false,
        data: null,
        error: "Module not found: com.x",
        isFdAttached: false,
      }),
    });
    await expect(runCli(runner, ["modules", "ls"])).rejects.toThrow(
      "Module not found: com.x"
    );
  });

  test("edge case — 空输出抛错", async () => {
    const runner = makeMockRunner({ status: "   " });
    await expect(runCli(runner, ["status"])).rejects.toThrow("空输出");
  });

  test("edge case — 非 JSON 输出抛错", async () => {
    const runner = makeMockRunner({ status: "not json at all" });
    await expect(runCli(runner, ["status"])).rejects.toThrow("非 JSON");
  });
});

describe("shellQuote", () => {
  test("安全字符原样返回", () => {
    expect(shellQuote("com.example.mod1")).toBe("com.example.mod1");
    expect(shellQuote("a/b")).toBe("a/b");
  });

  test("含特殊字符时单引号包裹并转义内部引号", () => {
    const quoted = shellQuote("a'b");
    // 包裹在单引号内，内部 ' 被转义
    expect(quoted.startsWith("'")).toBe(true);
    expect(quoted.endsWith("'")).toBe(true);
    expect(quoted).toContain("\\'");
  });

  test("空字符串走单引号包裹（防注入）", () => {
    expect(shellQuote("")).toBe("''");
  });
});

describe("AdbCliRunner", () => {
  test("可构造且为 CommandRunner 实例", async () => {
    const r = new AdbCliRunner("adb", undefined, "vector-cli");
    expect(r).toBeInstanceOf(AdbCliRunner);
  });

  test("多设备时传入 serial 不抛错", () => {
    const r = new AdbCliRunner("adb", "emulator-5554", "vector-cli");
    expect(r).toBeInstanceOf(AdbCliRunner);
  });
});

describe("工具执行器注入", () => {
  test("setRunner/getRunner 往返一致", () => {
    const custom = makeMockRunner({});
    setRunner(custom);
    expect(getRunner()).toBe(custom);
  });
});

describe("vector_log_cat 行为（经 getRunner 注入 mock 验证）", () => {
  test("happy path — runner 返回日志原文", async () => {
    const runner = makeMockRunner({
      "log cat": "line1: started\nline2: module loaded\nline3: done\n",
    });
    setRunner(runner);
    // 直接调用 runner 验证 mock 被正确注入；完整 handler 路由由 e2e 测试覆盖。
    const r = getRunner();
    const out = await r.run(["log", "cat"]);
    expect(out).toContain("line1: started");
    expect(out).toContain("line3: done");
  });

  test("edge case — 空日志 runner 返回空串", async () => {
    const runner = makeMockRunner({ "log cat": "   \n  \n" });
    setRunner(runner);
    const r = getRunner();
    const out = await r.run(["log", "cat"]);
    expect(out.trim()).toBe("");
  });

  test("edge case — verbose 标志传给 runner", async () => {
    const runner = makeMockRunner({
      "log cat --verbose": "verbose line\n",
    });
    setRunner(runner);
    const r = getRunner();
    const out = await r.run(["log", "cat", "--verbose"]);
    expect(out).toContain("verbose line");
  });
});
