import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DocumentSnapshot } from 'firebase/firestore';
import { Compass, Filter, Search } from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
} from '@shared/categories.config';
import type {
  Report,
  ReportCategory,
  ReportStatus,
  ReportType,
} from '@shared/types';
import { fetchReportsPage } from '@/services/firestore.service';
import { ReportCard } from '@/components/ReportCard';
import { EmptyState, LoadingState, ServiceNotice } from '@/components/States';

export function ExplorePage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [cursor, setCursor] = useState<DocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [category, setCategory] = useState<ReportCategory | 'all'>('all');
  const [reportType, setReportType] = useState<ReportType | 'all'>('all');
  const [status, setStatus] = useState<ReportStatus | 'all'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'urgency'>('newest');

  const [searchText, setSearchText] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [attributeFilter, setAttributeFilter] = useState('');
  const [afterDate, setAfterDate] = useState('');

  const availableTypes = useMemo<ReportType[]>(() => {
    if (category === 'all') {
      return ['lost', 'found', 'missing', 'stolen', 'sighted'];
    }
    return CATEGORY_DEFINITIONS[category].validReportTypes;
  }, [category]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchReportsPage({
        category,
        reportType,
        status,
        sortBy,
        pageSize: 12,
      });
      setReports(res.reports);
      setCursor(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Failed to load reports from Firestore.',
      );
    } finally {
      setLoading(false);
    }
  }, [category, reportType, status, sortBy]);

  useEffect(() => {
    setReportType('all');
  }, [category]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadMore = async () => {
    if (!hasMore || !cursor) return;
    setLoadingMore(true);
    try {
      const res = await fetchReportsPage({
        category,
        reportType,
        status,
        sortBy,
        pageSize: 12,
        cursor,
      });
      setReports((prev) => [...prev, ...res.reports]);
      setCursor(res.lastDoc);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const hay = `${r.title} ${r.description} ${r.tags.join(' ')} ${Object.values(
          r.attributes,
        ).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (tagFilter.trim()) {
        const tq = tagFilter.trim().toLowerCase().replace(/^#/, '');
        if (!r.tags.some((t) => t.toLowerCase().includes(tq))) return false;
      }
      if (locationFilter.trim()) {
        const lq = locationFilter.trim().toLowerCase();
        if (!r.location.approximateLabel.toLowerCase().includes(lq)) return false;
      }
      if (attributeFilter.trim()) {
        const aq = attributeFilter.trim().toLowerCase();
        const attrVals = Object.values(r.attributes).join(' ').toLowerCase();
        if (!attrVals.includes(aq)) return false;
      }
      if (afterDate) {
        if (Date.parse(r.incidentAt) < Date.parse(afterDate)) return false;
      }
      return true;
    });
  }, [reports, searchText, tagFilter, locationFilter, attributeFilter, afterDate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Explore Unified Feed</h1>
        <p className="text-sm text-slate-600">
          Option 2 — Manual search &amp; filtering across Personal Belongings, Vehicles, and Pets.
        </p>
      </div>

      <section aria-label="Search and filters" className="card space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search reports by keyword"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search title, description, brand, breed, colour..."
              className="input-field pl-9"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory | 'all')}
            className="input-field"
          >
            <option value="all">All Categories</option>
            <option value="belongings">Personal Belongings</option>
            <option value="vehicles">Vehicles</option>
            <option value="pets">Pets</option>
          </select>

          <select
            aria-label="Filter by report type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType | 'all')}
            className="input-field"
          >
            <option value="all">All Report Types</option>
            {availableTypes.map((t) => (
              <option key={t} value={t}>
                {REPORT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder="Tag (e.g. #backpack)"
            className="input-field"
          />
          <input
            type="text"
            aria-label="Filter by location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Area / neighborhood"
            className="input-field"
          />
          <input
            type="text"
            aria-label="Filter by attribute"
            value={attributeFilter}
            onChange={(e) => setAttributeFilter(e.target.value)}
            placeholder="Attribute (e.g. Yamaha, Golden)"
            className="input-field"
          />
          <input
            type="date"
            aria-label="Incident after date"
            value={afterDate}
            onChange={(e) => setAfterDate(e.target.value)}
            className="input-field"
          />
          <div className="flex gap-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ReportStatus | 'all')}
              className="input-field"
            >
              <option value="all">Any Status</option>
              {(Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]).map((s) => (
                <option key={s} value={s}>
                  {REPORT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort reports"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'oldest' | 'urgency')
              }
              className="input-field"
            >
              <option value="newest">Newest</option>
              <option value="urgency">Urgency</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>
      </section>

      {loadError && (
        <ServiceNotice
          kind="warning"
          title="Could not query Firestore reports"
          message={`${loadError} Ensure Cloud Firestore is enabled and firestore.rules / firestore.indexes.json are deployed (npx firebase-tools deploy --only firestore).`}
        />
      )}

      {loading ? (
        <LoadingState label="Searching reports..." />
      ) : filteredReports.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No matching reports found"
          description="Try broadening your category, tag, location, or date filters, or use AI Search with a photo or rough sketch."
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Compass className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Showing {filteredReports.length} report(s)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredReports.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="btn-secondary"
              >
                {loadingMore ? 'Loading more...' : 'Load More Reports'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
