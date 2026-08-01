## 목표
로그인한 아무 교사나 전 교직원의 이메일·접속시각을 읽을 수 있는 문제를 막되, 화면에 필요한 **이름/아바타 표시**는 그대로 동작하게 한다.

## 1. 데이터베이스 변경 (마이그레이션 1건)

1. 공개용 뷰 `public.profiles_public` 생성 (`security_invoker = on`)
   - 노출 컬럼: `id`, `name`, `avatar_url`, `verified_at`
   - 제외 컬럼: `email`, `last_seen_at`, `created_at`, `updated_at`
   - `GRANT SELECT ... TO authenticated`
2. 뷰가 모든 행을 보여줄 수 있도록, 원본 테이블에 뷰 전용 최소 읽기 경로를 유지
   - 기존 `profiles_select_all` 정책 삭제
   - 새 정책 `profiles_select_self_or_admin`: 본인 행(`id = auth.uid()`) 또는 관리자(`has_role(auth.uid(),'admin')`)만 원본 테이블 SELECT 허용
   - 뷰는 `security_invoker`라 위 정책의 제약을 받으므로, 이름 조회가 깨지지 않게 뷰 대상 별도 정책 `profiles_select_public_fields`를 함께 두거나, 뷰를 `security_invoker = off`(정의자 권한) + 안전 컬럼만 노출 방식으로 만든다. **후자를 채택**한다 — 뷰가 애초에 민감 컬럼을 포함하지 않으므로 정의자 권한으로도 유출 위험이 없다.
3. `UPDATE` 정책(`profiles_update_self`)은 변경하지 않는다.

결과: `profiles` 원본 = 본인 + 관리자만, `profiles_public` = 이름/아바타/인증여부만 전체 공개.

## 2. 프론트엔드 조회 경로 수정

- `src/context/AppContext.tsx`
  - `loadAllUsers()`: `from("profiles").select("*")` → `from("profiles_public").select("id,name,avatar_url,verified_at")`
  - 매퍼가 `email`을 요구하므로, 목록용 사용자에는 `email: ""`을 채우고 실제 이메일은 관리자 화면에서만 채운다.
  - `loadCurrentUser()`: 그대로 `profiles` 원본 사용(본인 행이므로 허용).
- `src/lib/db-mappers.ts`
  - `mapProfileToUser`가 `email` 없는 행도 받도록 `email`을 선택적으로 처리(`p.email ?? ""`).
- `src/pages/admin/AdminUsersPage.tsx`
  - 화면 마운트 시 관리자 권한으로 `profiles`에서 `id,email,last_seen_at`을 별도 조회해 목록에 병합. 관리자가 아니면 이메일 칸은 표시하지 않는다.
- `src/components/layout/AppShell.tsx`
  - 본인 이메일 표시는 `currentUser.email`(본인 행 조회) 유지 — 변경 없음.

## 3. 검증

- 관리자 계정: 사용자 관리 화면에 이메일이 정상 표시되는지 확인.
- 일반 교사 시점: 예약자 이름·담당자 이름·시간표 이름이 모두 정상 표시되고, `profiles`에서 타인 이메일 조회가 차단되는지 쿼리로 확인.
- Supabase 린터 재실행 후 해당 finding을 `mark_as_fixed` 처리.

## 기술 메모

`security_invoker=off` 뷰는 정의자 권한으로 동작하므로 RLS를 우회한다. 이 뷰는 민감 컬럼을 물리적으로 포함하지 않으며 `authenticated`에게만 GRANT하므로, 노출 범위는 "로그인 사용자에게 이름/아바타 공개"로 한정된다. `anon`에는 어떤 권한도 부여하지 않는다.
