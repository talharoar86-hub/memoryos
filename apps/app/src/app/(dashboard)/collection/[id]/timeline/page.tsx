'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useMemo } from 'react';
import { useCollectionTimeline } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

const FILTERS = ['All', 'Memories', 'Stories', 'Important dates'];

type TimelineItem = {
  id: string;
  title: string;
  date: string;
  href: string;
  type: string;
};

type MonthGroup = {
  month: string;
  monthNum: number;
  items: TimelineItem[];
};

type YearGroup = {
  year: string;
  months: MonthGroup[];
  totalItems: number;
};

export default function TimelinePage() {
  const params = useParams();
  const id = params.id as string;
  const [filter, setFilter] = useState('All');
  const [expandedYears, setExpandedYears] = useState<Set<string>>(new Set());
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());
  const { data, loading, error, refetch } = useCollectionTimeline(id, filter);

  const items = (data?.data || []) as TimelineItem[];

  const groupedData = useMemo((): YearGroup[] => {
    const yearMap = new Map<string, Map<number, TimelineItem[]>>();

    for (const item of items) {
      const date = new Date(item.date);
      const year = date.getFullYear().toString();
      const monthNum = date.getMonth();

      if (!yearMap.has(year)) {
        yearMap.set(year, new Map());
      }
      const monthMap = yearMap.get(year)!;
      if (!monthMap.has(monthNum)) {
        monthMap.set(monthNum, []);
      }
      monthMap.get(monthNum)!.push(item);
    }

    const years: YearGroup[] = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (const [year, monthMap] of yearMap.entries()) {
      const months: MonthGroup[] = [];
      let totalItems = 0;

      for (let m = 11; m >= 0; m--) {
        if (monthMap.has(m)) {
          const monthItems = monthMap.get(m)!;
          totalItems += monthItems.length;
          months.push({
            month: monthNames[m],
            monthNum: m,
            items: monthItems.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
          });
        }
      }

      years.push({ year, months, totalItems });
    }

    return years.sort((a, b) => parseInt(b.year, 10) - parseInt(a.year, 10));
  }, [items]);

  if (loading && !data) return <LoadingState variant="list" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={refetch} />;

  const toggleYear = (year: string) => {
    const newSet = new Set(expandedYears);
    if (newSet.has(year)) {
      newSet.delete(year);
    } else {
      newSet.add(year);
    }
    setExpandedYears(newSet);
  };

  const toggleMonth = (year: string, monthNum: number) => {
    const key = `${year}-${monthNum}`;
    const newSet = new Set(expandedMonths);
    if (newSet.has(key)) {
      newSet.delete(key);
    } else {
      newSet.add(key);
    }
    setExpandedMonths(newSet);
  };

  const isYearExpanded = (year: string) => expandedYears.has(year);
  const isMonthExpanded = (year: string, monthNum: number) => expandedMonths.has(`${year}-${monthNum}`);

  return (
    <>
      <section className="collab-section timeline-section">
        <div className="timeline-header">
          <h2>Timeline</h2>
          <p className="timeline-subtitle">Your journey through time</p>
        </div>
        <div className="collab-filters timeline-filters">
          {FILTERS.map((f) => (
            <button
              key={f}
              className={`collab-filter${filter === f ? ' collab-filter-active' : ''}`}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
            >
              {f}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <LoadingState variant="list" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : items.length === 0 ? (
          <div className="empty-state empty-state-compact timeline-empty">
            <span className="empty-state-icon" aria-hidden>📅</span>
            <h3 className="empty-state-title">Nothing on the timeline yet</h3>
            <p className="empty-state-text">Add memories, create stories, and mark important dates to build your timeline.</p>
          </div>
        ) : (
          <div className="timeline-container">
            {groupedData.map((yearGroup) => {
              const yearExpanded = isYearExpanded(yearGroup.year);
              return (
                <div key={yearGroup.year} className="timeline-year">
                  <button
                    className="timeline-year-header"
                    onClick={() => toggleYear(yearGroup.year)}
                    aria-expanded={yearExpanded}
                  >
                    <span className="timeline-year-label">{yearGroup.year}</span>
                    <span className="timeline-year-count">{yearGroup.totalItems} {yearGroup.totalItems === 1 ? 'moment' : 'moments'}</span>
                    <svg
                      className={`timeline-chevron ${yearExpanded ? 'expanded' : ''}`}
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>

                  {yearExpanded && (
                    <div className="timeline-year-content">
                      {yearGroup.months.map((monthGroup) => {
                        const monthExpanded = isMonthExpanded(yearGroup.year, monthGroup.monthNum);
                        const monthKey = `${yearGroup.year}-${monthGroup.monthNum}`;
                        return (
                          <div key={monthKey} className="timeline-month">
                            <button
                              className="timeline-month-header"
                              onClick={() => toggleMonth(yearGroup.year, monthGroup.monthNum)}
                              aria-expanded={monthExpanded}
                            >
                              <span className="timeline-month-label">{monthGroup.month}</span>
                              <span className="timeline-month-count">{monthGroup.items.length} {monthGroup.items.length === 1 ? 'moment' : 'moments'}</span>
                              <svg
                                className={`timeline-chevron ${monthExpanded ? 'expanded' : ''}`}
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M6 9l6 6 6-6" />
                              </svg>
                            </button>

                            {monthExpanded && (
                              <ul className="timeline-month-items">
                                {monthGroup.items.map((item) => (
                                  <li key={item.id} className="timeline-item">
                                    <div className="timeline-item-marker" />
                                    <div className="timeline-item-content">
                                      <time className="timeline-item-date" dateTime={item.date}>
                                        {new Date(item.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                                      </time>
                                      <Link href={item.href} className="timeline-item-title">
                                        {item.title}
                                      </Link>
                                      <span className="timeline-item-type">{item.type}</span>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}