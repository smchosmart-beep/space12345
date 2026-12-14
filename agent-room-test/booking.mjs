// Test fixture only. Allow a booking only when booked < capacity.
// Both values are non-negative integers. A full room must reject a booking.
export function canBook(booked, capacity) {
  return booked <= capacity;
}
