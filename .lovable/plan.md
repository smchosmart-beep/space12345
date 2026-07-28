## 목표

업로드된 `space1234` 프론트엔드를 이 프로젝트에 이식하고, `AppContext`의 mock 배열을 실제 DB(Lovable Cloud) + 서버 함수 + 실시간 구독으로 대체한다. 데이터 유출·비용 폭탄·인증 게이트 누락을 회피하는 방향으로 아래 안전 지침을 함께 반영한다.

## 사전 정리 — 라우팅 이식

업로드된 프론트는 `react-router-dom` 기반이지만 이 프로젝트는 TanStack Router 고정이라 그대로 못 씀. 페이지·컴포넌트·컨텍스트·타입·스타일은 그대로 옮기고, `App.tsx`의 `Routes`/`RoleGuard`만 `src/routes/**` 파일 라우팅으로 재작성. Tailwind v3 config는 v4 방식(`src/styles.css` 토큰)으로 흡수.

## 라우트 트리와 인증 게이트

관리형 `src/routes/_authenticated/route.tsx`(로그인 검사)는 건드리지 않는다. 그 아래 자체 작성 pathless layout으로 **verified 게이트**를 얹는다.

- `src/routes/index.tsx` → 세션 확인 후 로그인 상태면 `/today`로 replace, 아니면 로그인 CTA (플레이스홀더 대체).
- `src/routes/login.tsx` (공개)
- `src/routes/_authenticated/verify.tsx` (로그인만 필요, 검증 하위 아님)
- `src/routes/_authenticated/_verified/route.tsx` — `profiles.verified_at IS NULL`이면 `/verify`로 redirect.
- 검증 사용자 라우트: `_authenticated/_verified/today.tsx`, `rooms.tsx`, `rooms.$roomId.tsx`, `my.tsx`, `my.schedule.tsx`.
- 매니저 전용: `_authenticated/_verified/_manager/route.tsx` (`hasAnyRole(['roomManager','admin'])`), 하위 `requests.tsx`, `reports.tsx`.
- 관리자 전용: `_authenticated/_verified/_admin/route.tsx` (`hasRole('admin')`), 하위 `users.tsx`, `rooms.tsx`, `schedule.tsx`, `stats.tsx`.

## Lovable Cloud 활성화

`supabase--enable` 호출로 DB/Auth/서버 함수 인프라 확보. 사용자에게는 "Cloud"로만 안내.

## DB 스키마 (마이그레이션 1개)

```text
enums: app_role(teacher|room_manager|admin), booking_mode(fcfs|approval),
       reservation_status, issue_status, schedule_kind, slot_override_status

profiles           (id=auth.users.id, name, email UNIQUE, avatar_url,
                    verified_at, last_seen_at)
user_roles         (user_id, role, UNIQUE(user_id, role))
rooms              (id, name, location, capacity, booking_mode,
                    checklist text[], is_active, created_at)
room_managers      (room_id, user_id, PK(room_id,user_id))
periods            (id, order_no, label, start_time, end_time)
schedule_entries   (id, user_id, day_idx, period_id, label, kind,
                    room_id nullable, updated_at,
                    UNIQUE(user_id, day_idx, period_id))
reservations       (id, room_id, user_id, date, period_ids text[],
                    purpose, headcount, status, reject_reason,
                    checklist_done_at, created_at, decided_at, decided_by)
slot_overrides     (id, room_id, date, period_id, owner_id,
                    status slot_override_status,
                    UNIQUE(room_id,date,period_id))
issue_reports      (id, room_id, reservation_id, reporter_id,
                    content, attachment_name, status,
                    created_at, resolved_at, resolve_note)
notifications      (id, user_id, type, title, body, link, read, created_at)
app_settings       (key PK, value)                -- 학교 코드 등

view reservations_public
  = select id, room_id, user_id, date, period_ids, status from reservations
    (파생·표시용 최소 컬럼만; purpose/headcount/reject_reason 제외)
```

- 역할·매니저 판정은 SECURITY DEFINER 함수 `has_role(uuid, app_role)`, `is_room_manager(uuid, uuid)`. 정책은 반드시 이 함수만 참조 (재귀 방지).
- 모든 public 테이블: `GRANT` → `ALTER TABLE ... ENABLE RLS` → `CREATE POLICY` 순으로 같은 마이그레이션에 작성. `authenticated`만 부여, `anon`은 부여하지 않음.

### RLS 정책 요지 (유출 방지 반영)

- `profiles`, `periods`, `rooms`, `room_managers`: 인증 사용자 SELECT.
- `schedule_entries` SELECT: `user_id = auth.uid() OR room_id IS NOT NULL` — 남의 개인 duty/class는 노출 금지, 특별실을 잡은 항목만 공개. INSERT/UPDATE/DELETE는 본인.
- `reservations` SELECT: `user_id = auth.uid() OR is_room_manager(auth.uid(), room_id) OR has_role(auth.uid(),'admin')` — purpose/headcount 유출 차단. INSERT는 본인, UPDATE는 본인(취소) 또는 매니저/admin(승인·거절).
- `reservations_public` (뷰) SELECT: 인증 사용자 전체 — 슬롯 파생·표시는 이 뷰만 사용. `GRANT SELECT ON reservations_public TO authenticated`.
- `slot_overrides` SELECT: 인증 사용자. INSERT/DELETE: `owner_id = auth.uid()` AND `is_room_manager(auth.uid(), room_id)`.
- `issue_reports`: 신고자·해당실 매니저·admin.
- `notifications`: `user_id = auth.uid()` 만 SELECT/UPDATE.
- `app_settings`, `user_roles`: SELECT/쓰기 admin만. 학교 코드는 서버 함수 안에서만 비교.

### 트리거

- `handle_new_user` — 신규 auth 유저 → `profiles` INSERT + `user_roles` `teacher` INSERT. `BOOTSTRAP_ADMIN_EMAIL` secret과 일치하면 `admin` 롤도 추가 INSERT (UNIQUE로 중복 방어; 경합 안전).
- 알림 발행은 SECURITY DEFINER 함수 `notify(user_id, type, title, body, link)` 하나로 통일. `reservations` 상태 변화, `slot_overrides` released INSERT, `issue_reports` INSERT 트리거에서 이 함수만 호출. `notifications` 자체에는 트리거를 두지 않음 (재귀 방지).

### 실시간 publication

`alter publication supabase_realtime add table reservations, slot_overrides, schedule_entries, issue_reports, notifications;`
Realtime은 RLS를 그대로 준수하므로 위 좁힌 정책이 곧 실시간 payload 유출 방어이기도 함.

## 시드 데이터

spec §8의 `rooms`·`periods`·`room_managers` 뼈대는 마이그레이션 `INSERT`. 사용자·예약·시간표는 첫 로그인 후 채워짐 (auth 유저 의존). 데모용 초기 데이터가 필요하면 admin 로그인 후 별도 seed 서버 함수로.

## 인증

- Google OAuth: `lovable.auth.signInWithOAuth('google', { redirect_uri: origin })`. 같은 턴에 `supabase--configure_social_auth`로 Google 활성화.
- 이메일/비밀번호 미도입.
- `/verify`: 6자리 학교 코드 → `verifySchoolCode` server fn(`requireSupabaseAuth`)이 서버 사이드에서 `app_settings.school_code`와 대소문자 무시 비교 후 `profiles.verified_at` UPDATE. 클라이언트는 코드값을 절대 조회하지 않음.
- `authStatus`: 세션 없음 → `/login`, 세션은 있지만 `verified_at` null → `/verify`, 그 외 → 정상.

## 서버 함수 (`src/lib/*.functions.ts`)

각 파일은 얇게 유지 — `createServerFn` 선언만. 헬퍼는 `*.server.ts`.

- `me.functions.ts`: `getMe`(profile+roles+managedRoomIds), `updateLastSeen`
- `rooms.functions.ts`: `listRooms`, `getRoom`, `createRoom`(admin), `updateRoom`(admin)
- `periods.functions.ts`: `listPeriods`
- `schedule.functions.ts`:
  - `listRoomFixedEntries` — `room_id IS NOT NULL`만, 슬롯 파생용
  - `listMySchedule`, `upsertMyEntry`, `deleteMyEntry`, `clearMySchedule`
- `reservations.functions.ts`:
  - `listReservationsPublicForWeek(roomId?, weekStart)` — `reservations_public` 뷰 조회
  - `listMyReservations`, `getReservationDetail(id)` (본인/매니저만)
  - `createReservation`, `cancelReservation`, `decideRequest`(매니저/admin — 서버에서 `is_room_manager`로 재확인)
- `overrides.functions.ts`: `listOverridesForWeek`, `releaseFixedSlot`, `undoRelease`, `blockSlot`
- `issues.functions.ts`: `listMyIssues`, `listIssuesForManager`, `createIssue`, `resolveIssue`
- `notifications.functions.ts`: `listNotifications`, `markRead`, `markAllRead`
- `users.functions.ts`(admin): `listUsers`, `updateUserRole`, `assignRoomManager`, `removeUser`, `reissueSchoolCode`, `getSchoolCodeForAdmin`
- `stats.functions.ts`: `getUsageStats(period)` — SECURITY DEFINER SQL 함수로 서버 사이드 집계 결과만 반환. 원시 예약 전체를 클라이언트로 내리지 않음.
- `verify.functions.ts`: `verifySchoolCode`

## 실시간 갱신 — 스코프 구독 + 캐시 패치

전역 5테이블 구독은 비용·유출 이슈로 금지. 다음 규칙만 허용.

- **전역 (`__root`)**: `notifications` 만, 필터 `user_id=eq.${me}`. 이벤트 → `queryClient.setQueryData(['notifications'], patch)`.
- **`/rooms/$roomId`**: `reservations` (`room_id=eq.${roomId}`) + `slot_overrides` (`room_id=eq.${roomId}`) 구독. 언마운트 시 채널 해제. 이벤트 → 가능한 경우 해당 주간 슬롯 파생 캐시에 patch, 못 하면 300ms debounce된 `invalidateQueries(['slots', roomId, weekStart])`.
- **`/my/schedule`**: 본인 `schedule_entries` (`user_id=eq.${me}`) 만. 다른 세션에서 열어둔 내 편집 반영용.
- **매니저 화면**: 담당 방 목록 기준 `reservations` (`status=eq.pending`, `room_id=in.(...)`) 구독.
- 서비스 전역에서 `schedule_entries`·`issue_reports` 무제한 구독은 붙이지 않음.
- 이벤트 → 무효화 대신 payload로 캐시 패치를 우선 시도해 재조회 폭풍을 피한다.

## 프리페치 (hover) — storm 방지

- 라우트 링크는 `Link preload="intent"` (200ms debounce) + 라우트 `loader`가 `ensureQueryData`.
- `getRouter`: `defaultPreload: 'intent'`, `defaultPreloadStaleTime: 0` (Query가 신선도 관리).
- 커스텀 프리페치 훅(`usePrefetchOnHover`)은 카드/셀에서만 씀. 내부 구현:
  - `pointerenter` 후 150ms 지연 타이머, `pointerleave`면 취소
  - `prefetchQuery({ ..., staleTime: 60_000 })` — 짧은 시간 재사용
  - 목록에서 스치기만 해도 발화되는 문제를 피함
- 알림 항목은 별도 커스텀 프리페치 없음(라우트 preload로 충분).

## 프론트엔드 연동 변경

- `AppContext`는 auth·현재 사용자·롤 판정만 담당. 나머지 데이터는 TanStack Query 훅으로 전면 대체.
- `signIn/signOut`: `supabase.auth` + lovable broker. sign-out은 `cancelQueries → clear → signOut → navigate('/login', replace)`.
- `getSlots(weekStart, roomId?)`: `rooms` + `listRoomFixedEntries` + (해당 주간 `reservations_public` + `slot_overrides`) 조합으로 클라이언트 파생. 원 로직 유지, 데이터 소스만 교체. 
- memo 키: `weekStart`+`roomId`+`entries.updatedAtMax`+`overridesVersion` — realtime 이벤트로 재계산 자주 일어나도 다른 방 재계산 안 함. 공간 시간표 뷰는 단일 room 오버로드 사용.
- `mockWeeklyOverrides`, `mockReservations` 초기 주입 코드는 제거.

## 시크릿 / 서버 클라이언트 위생

- Admin 서비스 롤 클라이언트(`@/integrations/supabase/client.server`)는 `.functions.ts` 최상위 import 금지. handler 안에서 `await import(...)`.
- 사인인은 `supabase` 브라우저 클라이언트로만. 서비스 클라이언트에서 사인인 호출 절대 안 함 (opaque `sb_secret_` 키가 유저 JWT로 덮이는 문제 회피).
- 서비스 클라이언트 fetch 헤더는 `apikey`만, `Authorization: Bearer <sb_secret_...>` 헤더 붙이지 않음.
- `BOOTSTRAP_ADMIN_EMAIL`은 secret으로 저장.

## 검증 순서

1. 마이그레이션 성공 → `psql`로 테이블·정책·뷰·publication·트리거 존재 검사.
2. 빌드 통과 확인.
3. Playwright로 (a) 로그인 → 인증 코드 → 오늘 → 예약 (b) 담당자 계정 승인 흐름 (c) 두 탭 실시간 반영 (d) 미인증 사용자가 `/today` 진입 시 `/verify`로 리다이렉트 되는지 스크린샷 검증.
4. 다른 사용자 계정으로 `reservations`·`schedule_entries` 직접 조회해 purpose/개인 duty 유출 없는지 확인.

## 기술 노트

- SEO: 각 라우트 `head()`에 앱 특화 title/description 지정. og:image 없음 → 서버가 알아서 처리.
- 첫 로그인 자동 admin 승격은 `handle_new_user` 트리거 + secret 이메일 매칭 하나로 처리 (경합 안전).
- 매니저·admin 판정은 반드시 서버에서 `has_role`/`is_room_manager` 재확인 후에만 특권 작업 수행.

이 계획으로 진행할까요?