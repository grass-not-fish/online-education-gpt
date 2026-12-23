/** 基础邮箱格式校验；演示环境不尝试判断邮箱是否真实存在。 */
export const isValidEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())

/** 注册密码固定为 8 位 ASCII 字母数字，且必须同时包含字母和数字。 */
export const isValidRegistrationPassword = (value: string): boolean =>
  /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8}$/.test(value)
