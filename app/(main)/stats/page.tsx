'use client';

import { SectionHeader } from '@/components/layout/main-nav';
import { Insights } from '@/components/insights';
import { PageScroll } from '@/components/layout/page-scroll';

export default function StatsPage() {
  return (
    <PageScroll>
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <SectionHeader />
        <Insights />
      </div>
    </PageScroll>
  );
}
