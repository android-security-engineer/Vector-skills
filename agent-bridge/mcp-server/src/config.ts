// 从环境变量读取 adb 调用配置。所有项有默认值，不依赖环境变量一定存在。

/** MCP Server 运行配置。 */
export interface VectorMcpConfig {
  /** adb 二进制路径。 */
  readonly adbPath: string;
  /** 设备序列号，多设备时必填；undefined 表示不指定（单设备）。 */
  readonly serial?: string;
  /** 设备端 vector-cli 路径。 */
  readonly cliPath: string;
}

/** 环境变量名常量，供测试引用。 */
export const ENV_KEYS = {
  adbPath: "VECTOR_ADB_PATH",
  serial: "VECTOR_DEVICE_SERIAL",
  cliPath: "VECTOR_CLI_PATH",
} as const;

/**
 * 从给定环境（默认 process.env）读取配置。
 * @param env  环境变量字典，默认 process.env。测试可注入。
 */
export function loadConfig(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): VectorMcpConfig {
  const adbPath = env[ENV_KEYS.adbPath]?.trim() || "adb";
  const serialRaw = env[ENV_KEYS.serial]?.trim();
  const serial = serialRaw ? serialRaw : undefined;
  const cliPath = env[ENV_KEYS.cliPath]?.trim() || "vector-cli";
  return { adbPath, serial, cliPath };
}
