import { useEffect, useMemo, useState } from 'react';
import {
  fetchRecentSightings,
  fetchReportsPage,
} from '@/services/firestore.service';
import type { Report, ReportCategory, Sighting } from '@shared/types';
import { ReportsMapView } from '@/components/GoogleMapsWidgets';
import { LoadingState } from '@/components/States';

export function MapPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<ReportCategory | 'all'>('all');
  const [areaFilter, setAreaFilter] = useState('');
  const [timeWindowHours, setTimeWindowHours] = useState<number>(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [rRes, sRes] = await Promise.all([
          fetchReportsPage({ pageSize: 50 }),
          fetchRecentSightings(30),
        ]);
        if (!active) return;
        setReports(rRes.reports);
        setSightings(sRes);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredReports = useMemo(() => {
    const cutoff =
      timeWindowHours > 0 ? Date.now() - timeWindowHours * 3600 * 1000 : 0;
    return reports.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (
        areaFilter.trim() &&
        !r.location.approximateLabel
          .toLowerCase()
          .includes(areaFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (cutoff > 0 && Date.parse(r.incidentAt) < cutoff) return false;
      return true;
    });
  }, [reports, category, areaFilter, timeWindowHours]);

  const filteredSightings = useMemo(() => {
    const cutoff =
      timeWindowHours > 0 ? Date.now() - timeWindowHours * 3600 * 1000 : 0;
    return sightings.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (
        areaFilter.trim() &&
        !s.location.approximateLabel
          .toLowerCase()
          .includes(areaFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (cutoff > 0 && Date.parse(s.observedAt) < cutoff) return false;
      return true;
    });
  }, [sightings, category, areaFilter, timeWindowHours]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Geographic Recovery Intelligence Map
        </h1>
        <p className="text-sm text-slate-600">
          Interactive Google Maps view of approximate public report locations and community
          sightings across all three categories.
        </p>
      </div>

      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <select
          aria-label="Filter map by category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ReportCategory | 'all')}
          className="input-field"
        >
          <option value="all">All Categories</option>
          <option value="belongings">Personal Belongings</option>
          <option value="vehicles">Vehicles</option>
          <option value="pets">Pets</option>
        </select>

        <input
          type="text"
          aria-label="Filter map by area"
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          placeholder="Filter area (e.g., Koramangala)"
          className="input-field"
        />

        <select
          aria-label="Filter map by time range"
          value={timeWindowHours}
          onChange={(e) => setTimeWindowHours(Number(e.target.value))}
          className="input-field"
        >
          <option value={0}>Any Time</option>
          <option value={24}>Last 24 Hours</option>
          <option value={168}>Last 7 Days</option>
          <option value={720}>Last 30 Days</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading map markers..." />
      ) : (
        <ReportsMapView
          reports={filteredReports}
          sightings={filteredSightings}
          heightClass="h-[540px]"
        />
      )}
    </div>
  );
}
