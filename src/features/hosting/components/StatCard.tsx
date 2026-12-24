import { Card } from "@/components/ui/Card";

export interface StatCardProps {
  label: string;
  value: string | number;
}

export function StatCard({ label, value }: StatCardProps) {
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-1">
        <p className="text-label-md text-ink-3">{label}</p>
        <p className="text-h2 text-ink tabular-nums">{value}</p>
      </div>
    </Card>
  );
}
