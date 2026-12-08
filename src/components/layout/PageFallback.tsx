/** Placeholder shown while a lazily loaded route chunk downloads. */
export function PageFallback() {
  return (
    <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
      Loading…
    </div>
  );
}
