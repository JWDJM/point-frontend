import {
  PASSWORD_RULES,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirm,
} from './validation';

describe('validateEmail', () => {
  it.each(['a@b.co', '  user@example.com  ', 'demo1@point.local'])('%s → 통과', (v) => {
    expect(validateEmail(v)).toBeNull();
  });

  it.each(['', '   ', 'no-at.com', 'a@b', 'a b@c.com'])('"%s" → 오류', (v) => {
    expect(validateEmail(v)).not.toBeNull();
  });
});

describe('validatePassword (서버 PasswordPolicy 와 동일, point-backend#58)', () => {
  it.each(['Pass1234!', 'Aa1!aaaa', 'Zz9~zzzz', 'A1b"c\'d`e', 'Aa1[' + 'b'.repeat(60)])(
    '%s → 통과',
    (v) => {
      expect(validatePassword(v)).toBeNull();
    },
  );

  it.each([
    ['', '입력'],
    ['Pass 1234!', '공백'],
    ['Pass1234!가', '한글'],
    ['Aa1!aaa', '8~64자'],
    ['Aa1!' + 'a'.repeat(61), '8~64자'],
    ['pass1234!', '대문자'],
    ['PASS1234!', '소문자'],
    ['Password!', '숫자'],
    ['Pass1234', '특수문자'],
  ])('"%s" → %s 안내', (v, hint) => {
    expect(validatePassword(v)).toContain(hint);
  });
});

describe('PASSWORD_RULES (가입 화면 체크 목록)', () => {
  it('조건별 충족 여부', () => {
    const met = (v: string) => PASSWORD_RULES.filter((r) => r.test(v)).map((r) => r.key);
    expect(met('Pass1234!')).toEqual(['length', 'upper', 'lower', 'digit', 'special']);
    expect(met('abc')).toEqual(['lower']);
    expect(met('')).toEqual([]);
  });
});

describe('validatePasswordConfirm', () => {
  it('같으면 통과, 다르면 오류', () => {
    expect(validatePasswordConfirm('Pass1234!', 'Pass1234!')).toBeNull();
    expect(validatePasswordConfirm('Pass1234!', 'Pass12345!')).toBe('비밀번호가 서로 달라요');
    expect(validatePasswordConfirm('Pass1234!', '')).not.toBeNull();
  });
});

describe('validateName', () => {
  it('공백만 있거나 30자를 넘으면 오류', () => {
    expect(validateName('홍길동')).toBeNull();
    expect(validateName('   ')).not.toBeNull();
    expect(validateName('가'.repeat(31))).not.toBeNull();
  });
});
