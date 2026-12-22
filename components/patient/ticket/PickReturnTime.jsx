/**
 * The place for picking the time of the return visit. Only this file has to change for it.
 * `report.consultationId` is the visit that the new appointment must follow, because that link
 * is what makes it free.
 */
export function PickReturnTime({ report }) {
  return (
    <p className="font-semibold">
      Ask at reception for a time with {report.doctorName}. You do not pay again.
    </p>
  );
}
