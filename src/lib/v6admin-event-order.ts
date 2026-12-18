// Display order only; never changes the dashboard or signup order.
export function orderManageEvents<T extends { id: string; eventDate: string; status: string }>(
  events: readonly T[],
  today: string,
): T[] {
  const bucket = (event: T) => (event.status === "closed" ? 2 : event.eventDate >= today ? 0 : 1);
  return [...events].sort((a, b) => {
    const aBucket = bucket(a);
    return (
      aBucket - bucket(b) ||
      (aBucket === 0
        ? a.eventDate.localeCompare(b.eventDate)
        : b.eventDate.localeCompare(a.eventDate)) ||
      a.id.localeCompare(b.id)
    );
  });
}
