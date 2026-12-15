export function ModulePlaceholder({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="mt-4 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
        Dieses Modul wird in einem der nächsten Schritte umgesetzt.
      </div>
    </section>
  );
}
