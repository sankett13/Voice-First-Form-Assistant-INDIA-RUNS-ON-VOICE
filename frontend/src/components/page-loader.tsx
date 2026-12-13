/**
 * Shown only while a page cannot be drawn yet, which is rare: data for the next step is
 * loaded before moving to it. The ring stays invisible for the first half second, so quick
 * waits show nothing at all and only a slow one (a cold reload, a slow network) shows it.
 */
export function PageLoader() {
  return (
    <div role="status" aria-label="Loading" className="fixed inset-0 z-50 grid place-items-center bg-canvas">
      <span className="page-loader-ring h-9 w-9 rounded-full border-[3px] border-indigo/15 border-t-indigo" aria-hidden="true" />
    </div>
  );
}
