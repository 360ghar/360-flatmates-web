/** Same public subset for the room search, static HTML and edge lookups. */
export const ROOM_QUERY = { property_type: "flatmate", purpose: "rent", status: "available" } as const;

export function isActiveRoom(row: {
  property_type?: string; purpose?: string; status?: string; is_available?: boolean;
}) {
  return row.property_type === ROOM_QUERY.property_type && row.purpose === ROOM_QUERY.purpose &&
    row.status === ROOM_QUERY.status && row.is_available === true;
}
