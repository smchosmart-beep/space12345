# 관리자 자동 학교인증 처리

## 현상
`smchosmart@gmail.com`은 이미 `admin` 역할까지 정상 부여됐지만(`user_roles`에 `teacher, admin` 존재), `profiles.verified_at`이 `null`이라 프론트의 `authStatus`가 `"unverified"`로 판정되어 학교 코드 입력 페이지에 갇힘.

원인: 기존 계획은 "부트스트랩 관리자 이메일 → admin 역할 자동 부여"까지만 다뤘고, 학교 코드 인증 우회는 명시하지 않아 `handle_new_user` 트리거와 프론트 어디에도 admin 예외가 없음.

## 수정 방침
관리자는 정의상 학교 코드 검증 대상이 아니므로 항상 인증된 것으로 취급. 두 계층에서 모두 방어:

1. **DB 마이그레이션 (즉시 복구 + 재발 방지)**
   - 기존 admin 사용자 백필: `UPDATE public.profiles SET verified_at = now() WHERE verified_at IS NULL AND id IN (SELECT user_id FROM public.user_roles WHERE role = 'admin');`
   - `handle_new_user` 트리거 갱신: 부트스트랩 이메일로 admin 역할을 넣는 분기에서 동일 트랜잭션 내에 `profiles.verified_at := now()`도 함께 설정.
   - 향후 관리자 승격 시 자동 인증되도록 `user_roles` INSERT 트리거 추가: `role = 'admin'` 행이 들어오면 해당 사용자의 `profiles.verified_at`이 null이면 `now()`로 채움.

2. **프론트 가드 (안전망)**
   - `src/context/AppContext.tsx`의 인증 상태 계산부에서 `user.verifiedAt || user.roles.includes('admin')` 를 verified 조건으로 사용해, 혹시 DB가 어긋난 상태여도 관리자는 곧바로 앱에 진입.

## 검증
- 마이그레이션 적용 후 `smchosmart@gmail.com` 재로그인(또는 페이지 새로고침)으로 학교 코드 화면을 건너뛰고 오늘 페이지가 뜨는지 확인.
- 새 관리자 계정을 하나 임시로 승격시켰다가 되돌려 트리거 동작만 SQL로 확인.
