import { PageContainer } from "@/components/layout/page-container";

export default function EmptyPage({ title }: { title: string }) {
  return (
    <PageContainer>
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      <div className="flex items-center justify-center h-[400px] border-2 border-dashed rounded-lg bg-card/50">
        <div className="text-center">
          <h3 className="text-lg font-medium text-foreground">Coming Soon</h3>
          <p className="text-muted-foreground mt-2 max-w-sm">
            The {title.toLowerCase()} feature is currently under development. Check back later!
          </p>
        </div>
      </div>
    </div>
    </PageContainer>
  );
}
