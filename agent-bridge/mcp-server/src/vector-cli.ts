// 封装对设备端 vector-cli 的调用。
// 安全约束：PC 侧只走 `adb shell vector-cli`，不直连 daemon socket（无 CLI token）。

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/** CliResponse 与设备端 Cli.kt 中的 data class 一致。 */
export interface CliResponse {
  success: boolean;
  data?: unknown;
  error?: string | null;
  isFdAttached?: boolean;
}

/** 可注入的命令执行器接口，便于测试用 mock 替换。 */
export interface CommandRunner {
  /** 执行命令，返回 stdout 文本。失败时抛含 stderr 的 Error。 */
  run(args: string[]): Promise<string>;
}

/** 默认执行器：经 adb shell 调用 vector-cli --json。 */
export class AdbCliRunner implements CommandRunner {
  constructor(
    /** adb 二进制路径，默认 "adb"。 */
    private readonly adbPath = "adb",
    /** 设备序列号（多设备时必填），可选。 */
    private readonly serial?: string,
    /** 设备端 vector-cli 路径，默认 "vector-cli"。 */
    private readonly cliPath = "vector-cli"
  ) {}

  async run(args: string[]): Promise<string> {
    const shellArgs: string[] = [];
    if (this.serial) {
      shellArgs.push("-s", this.serial);
    }
    // 设备侧命令：vector-cli --json <args...>。--json 必须在子命令之前。
    const deviceCmd = [this.cliPath, "--json", ...args];
    const shellCommand = deviceCmd.map(shellQuote).join(" ");
    shellArgs.push("shell", shellCommand);

    const { stdout } = await execFileAsync(this.adbPath, shellArgs, {
      maxBuffer: 16 * 1024 * 1024,
    });
    return stdout;
  }
}

/** POSIX shell 引号转义，防注入。导出以便测试。 */
export function shellQuote(s: string): string {
  if (/^[A-Za-z0-9_./=@:%+-]+$/.test(s)) return s;
  return "'" + s.replace(/'/g, "'\\''") + "'";
}

/**
 * 调用 vector-cli 子命令并解析 JSON。
 * @param runner  命令执行器
 * @param args    子命令参数，如 ["modules", "ls"]
 * @returns       解析后的 CliResponse
 * @throws        当 CLI 进程失败、或返回非 JSON、或 success=false 时抛出。
 */
export async function runCli(
  runner: CommandRunner,
  args: string[]
): Promise<CliResponse> {
  const stdout = await runner.run(args);
  const trimmed = stdout.trim();
  if (!trimmed) {
    throw new Error(`vector-cli ${args.join(" ")} 产出空输出`);
  }
  let parsed: CliResponse;
  try {
    parsed = JSON.parse(trimmed) as CliResponse;
  } catch {
    throw new Error(`vector-cli ${args.join(" ")} 产出非 JSON 输出: ${trimmed.slice(0, 200)}`);
  }
  if (!parsed.success) {
    throw new Error(parsed.error ?? `vector-cli ${args.join(" ")} 执行失败`);
  }
  return parsed;
}
