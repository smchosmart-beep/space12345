## 공간 삭제 기능 추가

### 배경
- 공간관리(AdminRoomsPage)에서 공간을 추가·수정·활성화만 가능하고, **삭제 기능이 없음**.
- DB 상 `rooms` 를 참조하는 모든 FK는 `ON DELETE CASCADE` 또는 `SET NULL` 이므로 삭제 시 예약/이슈/담당자 매핑/시간표 참조가 자동 정리됨.

### 변경 사항

1. `src/context/AppContext.tsx`
   - `AppContextValue` 에 `removeRoom(roomId: string): void` 추가.
   - 구현: 로컬 상태에서 해당 room + 관련 예약/이슈/시간표참조를 제거하고, `supabase.from("rooms").delete().eq("id", roomId)` 호출.
   - `value` 객체에 노출.

2. `src/pages/admin/AdminRoomsPage.tsx`
   - 컬럼 `action` 에 "삭제" 버튼 추가 (수정 옆, `variant="ghost"` + 빨간 텍스트).
   - 클릭 시 `ConfirmDialog` 로 "○○ 공간을 삭제하시겠어요? 예약·시간표·이슈 기록도 함께 삭제됩니다." 확인.
   - 확인 시 `removeRoom(r.id)` 호출 후 토스트 "○○ 공간을 삭제했어요.".
   - 편집 다이얼로그 하단(기존 공간 편집 시)에도 "이 공간 삭제" 링크형 버튼을 두어 편집 중에도 삭제 가능.

### 안전장치
- RLS: `rooms_admin_write` 정책(admin ALL)으로 이미 관리자만 삭제 가능.
- 실수 방지: 반드시 ConfirmDialog 를 거치며, 삭제되는 부수 데이터(예약/이슈/시간표 링크 해제)를 문구로 명시.
- 참조 정리는 DB CASCADE 로 원자적 처리되므로 실시간 구독으로 다른 화면(오늘/내 예약 등)도 자동 갱신됨.
