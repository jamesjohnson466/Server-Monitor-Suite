export default function NotFound() {
  return (
    <div className="flex h-[80vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-4xl font-bold font-mono text-destructive">404 - NOT_FOUND</h1>
      <p className="text-muted-foreground max-w-md">
        The requested endpoint could not be located in this zone.
      </p>
    </div>
  );
}
