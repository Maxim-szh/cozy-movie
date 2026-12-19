'use client';

import { Insights } from '@/components/insights';
import { SectionHeader } from '@/components/layout/main-nav';
import { useMemo } from 'react';
import { useActiveProfile } from '@/hooks/use-active-profile';
import { useAppData } from '@/hooks/use-app-data';
import { Card } from '@/components/ui/card';
import { AmbientDecor } from '@/components/decor/ambient-decor';
import { PageScroll } from '@/components/layout/page-scroll';

export default function StatsPage() {
  const { memberId } = useActiveProfile();
  const { members, movies, ratings } = useAppData();

  const me = members.find((m) => m.id === memberId);
  const partner = members.find((m) => m.id !== memberId);

  const stats = useMemo(() => {
    const totalAdded = movies.length;
    const watched = movies.filter((m) => m.status === 'watched');
    const myAdded = movies.filter((m) => m.added_by === me?.id).length;
    const partnerAdded = movies.filter((m) => m.added_by === partner?.id).length;

    const allRatings = ratings.map((r) => r.rating);
    const avgRating = allRatings.length ? allRatings.reduce((a, b) => a + b, 0) / allRatings.length : null;

    const topRated = watched.filter(m=>ratings.some(r=>r.movie_id===m.id))
      .map((movie) => {
        const movieRatings = ratings.filter((r) => r.movie_id === movie.id);
        const avg = movieRatings.length ? movieRatings.reduce((a, b) => a + b.rating, 0) / movieRatings.length : 0;
        return { movie, avg };
      })
      .sort((a, b) => b.avg - a.avg)[0];

    const totalSkips = movies.reduce((sum, m) => sum + m.skipped_count, 0);

    return { totalAdded, watchedCount: watched.length, myAdded, partnerAdded, avgRating, topRated, totalSkips };
  }, [movies, ratings, me, partner]);

  return (
    <PageScroll>
      <div className="relative flex flex-col gap-4">
        <AmbientDecor />

        <SectionHeader />
        <Insights />

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          <StatCard label="Всего добавлено" value={stats.totalAdded} accent="text-accent" />
          <StatCard label="Посмотрели" value={stats.watchedCount} accent="text-mint" />
          <StatCard label={`${me?.name ?? 'Ты'} добавил(а)`} value={stats.myAdded} accent="text-plum" />
          <StatCard label={`${partner?.name ?? 'Партнёр'} добавил(а)`} value={stats.partnerAdded} accent="text-sky" />
          <StatCard label="Средняя оценка" value={stats.avgRating ? stats.avgRating.toFixed(1) : '—'} accent="text-gold" />
          <StatCard label="Пропущено рулеткой" value={stats.totalSkips} accent="text-accent-2" />
        </div>

        {stats.topRated && (
          <Card className="gradient-border">
            <p className="mb-1 text-sm font-semibold text-cocoa-light">Самый высоко оценённый фильм</p>
            <p className="font-display text-2xl font-bold text-cocoa">{stats.topRated.movie.title}</p>
            <p className="text-lg font-bold text-accent">⭐ {stats.topRated.avg.toFixed(1)}</p>
          </Card>
        )}
      </div>
    </PageScroll>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string | number; accent: string }) {
  return (
    <Card className="py-6 text-center hover:-translate-y-0.5">
      <p className={`font-display text-3xl font-extrabold ${accent}`}>{value}</p>
      <p className="mt-1 text-xs text-cocoa-light">{label}</p>
    </Card>
  );
}
