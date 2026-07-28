## 목표
관리자가 교시(1교시 09:00–09:40 등)의 라벨과 시작/종료 시간을 커스터마이징할 수 있도록 한다. 기존 `periods` 테이블을 그대로 활용하고, 관리자 페이지에 편집 UI를 추가한다.

## 변경 사항

### 1) 관리자 페이지 신규: `/admin/periods` (교시 관리)
`src/pages/admin/AdminPeriodsPage.tsx` 신규 작성. 표 형태로 모든 교시를 편집:
- 컬럼: 순서(order_no), 라벨(예: "1교시"), 시작시간(HH:mm), 종료시간(HH:mm)
- 각 행마다 저장/삭제 버튼, 하단에 "교시 추가" 버튼
- 저장 시 유효성 검사: 시작 < 종료, 라벨 필수, 순서 중복 금지
- 기본 프리셋(1~7교시 40분) 되돌리기 버튼 제공

### 2) AppContext에 뮤테이션 추가
`src/context/AppContext.tsx`:
- `upsertPeriod(p: Period)` — id 있으면 update, 없으면 insert
- `removePeriod(id: string)` — DB delete + 로컬 필터
- `resetPeriodsToDefault()` — 기본 프리셋으로 replace
- 실행 후 로컬 `periods` state 갱신 및 실시간 반영

### 3) 라우팅 및 네비게이션
- `src/routes/$.tsx`의 라우트 리졸버에 `/admin/periods` 추가
- 관리자 사이드바 메뉴(어드민 네비 정의 위치)에 "교시 관리" 항목 추가

### 4) 백엔드
`periods` 테이블·RLS는 이미 있음(관리자 전체 쓰기, 인증 사용자 조회). 별도 마이그레이션 불필요.
- 다만 `reservations.period_ids`가 교시 id를 참조하므로, 사용 중인 교시 삭제 시 프론트에서 경고 및 차단(참조 검사 후 안내). 라벨/시간 수정은 안전.

### 5) 표시 반영
`periods`는 이미 `TodayPage`, `RoomTimetablePage`, `MySchedulePage`, `AdminSchedulePage`, `CalendarView` 등에서 컨텍스트 값을 그대로 사용하므로 저장 즉시 전 화면에 반영됨. 추가 수정 불필요.

## 기술 참고
- Period 타입: `{ id, orderNo, label, startTime, endTime }`
- DB 스키마 그대로(`periods.id text PK`) — 신규 생성 시 `p{orderNo}` 형태로 id 자동 부여
- 관리자 권한은 `has_role(auth.uid(),'admin')` RLS로 이미 강제됨
