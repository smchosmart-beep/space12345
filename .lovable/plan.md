# 프론트엔드 연결 및 관리자 부트스트랩 계획

## 1. 부트스트랩 관리자 설정
- 마이그레이션으로 `ALTER DATABASE ... SET app.bootstrap_admin_email = 'smchosmart@gmail.com'` 실행
- 이후 `smchosmart@gmail.com`으로 첫 로그인하면 `handle_new_user` 트리거가 `admin` 역할을 자동 부여
- 이미 가입한 상태라면 트리거는 재실행되지 않으므로, 마이그레이션에서 해당 이메일이 이미 `profiles`에 존재하면 `admin` 역할을 즉시 삽입하는 안전 블록도 함께 실행

## 2. Google OAuth 활성화
- `supabase--configure_social_auth`로 Google 관리형 자격증명 활성화
- 이메일/비밀번호 로그인은 비활성화 (`disable_providers: ["email"]`) — 학교 Google 계정 전제
- 로그인 페이지의 "Google로 계속하기" 버튼은 `lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin })` 사용

## 3. 업로드된 프론트엔드 소스 이식
- `/tmp/space/space1234/src/**` 전체를 프로젝트 `src/`에 병합 (`components`, `pages`, `context`, `hooks`, `types`, `data` 등)
- `App.tsx`, `PreviewApp.tsx`, `main.tsx`는 사용하지 않음(라우팅은 TanStack에서 재구성)
- `tailwind.config.js`의 brand/canvas/ink 토큰과 `@layer components`를 `src/styles.css`에 v4 문법으로 이식

## 4. TanStack Router 라우트 구성
- 공개 라우트: `src/routes/index.tsx`(로그인 페이지), `src/routes/auth/callback.tsx`(Google 콜백 후 원 목적지 복귀)
- 인증 게이트: 통합 관리형 `src/routes/_authenticated/route.tsx` 사용
- 인증 후 레이아웃: `src/routes/_authenticated/_app/route.tsx`
  - `verified_at`이 null이면 `VerifyPage`(학교코드 입력)만 렌더
  - 그 외에는 `AppShell` + `<Outlet />` + `<ChecklistWatcher />` + 전역 알림 Realtime 훅
- 페이지 라우트(각 파일은 얇게: 기존 페이지 컴포넌트를 그대로 마운트)
  - `_app/index.tsx` → TodayPage
  - `_app/rooms/index.tsx` → RoomsPage
  - `_app/rooms/$roomId.tsx` → RoomTimetablePage
  - `_app/my/index.tsx` → MyReservationsPage
  - `_app/my/schedule.tsx` → MySchedulePage
  - `_app/manage/requests.tsx`, `_app/manage/reports.tsx` (매니저/관리자 가드)
  - `_app/admin/users.tsx`, `admin/rooms.tsx`, `admin/schedule.tsx`, `admin/stats.tsx` (관리자 가드)
- `NavProvider`는 TanStack의 `useLocation/useNavigate/useParams`로 연결해 기존 `useNav()` 하위 컴포넌트는 그대로 재사용

## 5. AppContext → Supabase + TanStack Query 훅으로 교체
- `AppContext`는 유지하되 내부의 mock reducer/localStorage 로직을 다음 훅으로 교체:
  - 세션·프로필·역할 → `useCurrentUser` (auth.getUser + profiles + user_roles 조인)
  - 정적 조회 → `useRooms`, `usePeriods`, `useRoomManagers`
  - 예약/슬롯: 공용 파생은 `reservations_public` 뷰, 상세는 `reservations` 테이블 (본인·매니저·관리자만)
  - 개인 시간표: `schedule_entries` 본인 필터 + 특정 방의 room-attached 항목(공용)
  - 이슈 리포트: `issue_reports` (필터별)
  - 알림: `notifications` 본인
- 뮤테이션(예약 생성/취소/승인/거절, 반납, 체크리스트, 시간표 저장 등)은 `useMutation` + 관련 queryKey 무효화
- 학교 인증 코드 검증: `app_settings.school_code`를 `authenticated` 정책으로 조회 못 하므로, 인증 서버 함수(`createServerFn` + `requireSupabaseAuth`) `verifySchoolCode({code})`로 검증 → 성공 시 `profiles.verified_at = now()` 갱신

## 6. Realtime 구독 (표적 구독으로 비용 최소화)
- 전역 (`_authenticated/_app` 레이아웃 1개소):
  - `notifications` where `user_id=eq.<me>`
- 페이지별 (해당 페이지 마운트 시에만):
  - RoomTimetablePage: `reservations` where `room_id=eq.<roomId>`, `slot_overrides` where `room_id=eq.<roomId>`
  - TodayPage: 오늘 날짜의 전체 방 몇 개만 iterate하지 않고, `reservations` 필터 `date=eq.<today>` 단일 채널
  - ManageRequestsPage: `reservations` where `status=eq.pending` (매니저 방 목록으로 클라이언트 추가 필터)
  - ManageReportsPage: `issue_reports` where `status=eq.open`
  - MySchedulePage: `schedule_entries` where `user_id=eq.<me>`
- 이벤트 처리: 기본 `queryClient.setQueryData`로 부분 패치, 실패/불일치 시 `invalidateQueries` fallback
- 언마운트 시 `supabase.removeChannel` 필수 (useEffect cleanup)

## 7. 호버 프리페치
- `useDebouncedPrefetch(queryKey, fn, delay=200)` 훅 신설
- 적용 지점:
  - RoomsPage의 방 카드 → 해당 방 오늘 예약 프리페치
  - TodayPage의 방 카드 → RoomTimetablePage 데이터 프리페치
  - 시간표 셀 → 예약 다이얼로그에 필요한 슬롯 상세 프리페치
- TanStack Router `preload="intent"` 기본값 유지(라우트 자체 프리페치와 병행)

## 8. 정리 및 검증
- 기존 `App.tsx`/`PreviewApp.tsx`/`main.tsx`, `react-router-dom` 의존 제거
- `src/routes/index.tsx`(플레이스홀더)는 로그인 페이지로 교체 (로그인 상태면 `/today` 대신 `/`로 리다이렉트 아니고 `_authenticated`로 진입)
- 타입체크 실행, 로그인 흐름 브라우저로 재현 확인, 관리자 계정 로그인 후 admin UI 접근 확인

## 기술 노트(비전문 요약이 필요 없는 부분)
- 서버 함수: `src/lib/school.functions.ts`에 `verifySchoolCode` — `requireSupabaseAuth` 미들웨어, 서버측에서 `app_settings.school_code`와 대조(관리자 정책 우회 위해 `supabaseAdmin` 필요 → handler 내부 `await import('@/integrations/supabase/client.server')`)
- 라우트 게이트는 관리형 `_authenticated/route.tsx`(수정 금지)에 위임. 그 하위에 `_app` 레이아웃을 두어 verified 체크만 클라이언트에서 수행
- 서버 함수 사용을 위해 `src/start.ts`에 `attachSupabaseAuth`(또는 프로젝트별 미들웨어) 등록 확인
