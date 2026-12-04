/**
 * 가입·로그인 입력 검증. 서버(AuthController.SignupRequest) 규칙과 같다 — 서버가 최종 판단하고, 여기서는 빠른 안내만.
 * 오류가 없으면 null.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** 공백 제외 ASCII (bcrypt 72바이트 제한 안쪽, 한글 제외) */
const PRINTABLE_ASCII = /^[\x21-\x7E]*$/;

/**
 * 가입 비밀번호 규칙 (point-backend#58 PasswordPolicy 와 같은 순서). 가입 화면의 체크 목록에도 쓴다.
 * 로그인에는 적용하지 않는다 (규칙 강화 전 가입자).
 */
export const PASSWORD_RULES = [
  { key: 'length', label: '8~64자', test: (v: string) => v.length >= 8 && v.length <= 64 },
  { key: 'upper', label: '대문자', test: (v: string) => /[A-Z]/.test(v) },
  { key: 'lower', label: '소문자', test: (v: string) => /[a-z]/.test(v) },
  { key: 'digit', label: '숫자', test: (v: string) => /\d/.test(v) },
  {
    key: 'special',
    label: '특수문자',
    test: (v: string) => /[\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]/.test(v),
  },
] as const;

const PASSWORD_RULE_MESSAGE: Record<(typeof PASSWORD_RULES)[number]['key'], string> = {
  length: '8~64자로 입력해 주세요',
  upper: '대문자를 1자 이상 넣어 주세요',
  lower: '소문자를 1자 이상 넣어 주세요',
  digit: '숫자를 1자 이상 넣어 주세요',
  special: '특수문자를 1자 이상 넣어 주세요',
};

export const NAME_MAX = 30;

export function validateEmail(email: string): string | null {
  const v = email.trim();
  if (!v) return '이메일을 입력해 주세요';
  if (v.length > 255 || !EMAIL.test(v)) return '이메일 형식이 올바르지 않아요';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return '비밀번호를 입력해 주세요';
  if (/\s/.test(password)) return '비밀번호에 공백은 쓸 수 없어요';
  if (!PRINTABLE_ASCII.test(password)) return '영문 키보드 문자로 입력해 주세요 (한글 제외)';
  const failed = PASSWORD_RULES.find((rule) => !rule.test(password));
  return failed ? PASSWORD_RULE_MESSAGE[failed.key] : null;
}

export function validatePasswordConfirm(password: string, confirm: string): string | null {
  if (!confirm) return '비밀번호를 한 번 더 입력해 주세요';
  return password === confirm ? null : '비밀번호가 서로 달라요';
}

export function validateName(name: string): string | null {
  const v = name.trim();
  if (!v) return '이름을 입력해 주세요';
  if (v.length > NAME_MAX) return `${NAME_MAX}자 이하로 입력해 주세요`;
  return null;
}
