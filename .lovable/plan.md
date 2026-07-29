## 목표
SECURITY DEFINER 함수들의 EXECUTE 권한을 최소화하여 Supabase 린터 경고(0028, 0029) 두 건을 해소한다. 프론트엔드 코드 변경 없음.

## 사전 검토 결과 (안전 확인)
- `notify`: 트리거에서만 호출 → REVOKE 안전
- `get_usage_stats`: 현재 프론트에서 미사용(AdminStatsPage는 reservations 직접 집계) → 무영향
- `has_role`: `school.functions.ts` RPC + RLS 정책 사용, 둘 다 authenticated → authenticated 유지
- `is_room_manager`: RLS 정책 내부 전용, authenticated 세션에서 평가 → authenticated 유지
- 트리거 함수들: 자동 발화, EXECUTE 권한 무관 → REVOKE 안전
- 서버 비용 영향 없음, 다른 기능 영향 없음

## 작업 (단일 마이그레이션)

1. **`notify(uuid, text, text, text, text)`** — 알림 스팸/피싱 방지
   - `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`
   - 트리거는 SECURITY DEFINER로 계속 정상 발화

2. **`get_usage_stats(date, date)`** — 관리자 통계 보호
   - `REVOKE EXECUTE ... FROM PUBLIC, anon`
   - `authenticated`는 유지하되 함수 본문 시작에 admin 체크 추가:
     ```sql
     IF NOT public.has_role(auth.uid(), 'admin') THEN
       RAISE EXCEPTION 'Forbidden';
     END IF;
     ```

3. **트리거 전용 함수** — 외부 호출 차단
   - 대상: `handle_new_user`, `on_reservation_decided`, `on_issue_created`, `auto_verify_admin`, `set_updated_at`
   - `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated`

4. **`has_role`, `is_room_manager`** — anon만 차단
   - `REVOKE EXECUTE ... FROM PUBLIC, anon`
   - `authenticated`는 유지 (RLS 정책 및 school.functions.ts에서 사용)

## 검증
- `supabase--linter` 재실행하여 두 경고 해소 확인
- 로그인/신규 가입, 예약 승인·거절 알림, 이슈 리포트 알림 정상 동작 확인
- 관리자 계정으로 학교 코드 재발급(`reissueSchoolCode` → `has_role` RPC) 정상 동작 확인
