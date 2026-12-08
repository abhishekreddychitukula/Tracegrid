import { useId, useState } from "react";
import {
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Marker,
} from "@vis.gl/react-google-maps";
import { Crosshair, MapPin } from "lucide-react";
import { googleMapsApiKey, isGoogleMapsConfigured } from "@/config/firebase";
import type { GeoLocation, Report, Sighting } from "@shared/types";
import { CategoryBadge, ReportTypeBadge } from "./Badges";
import { Link } from "react-router-dom";

export function MapLocationPicker({
  value,
  onChange,
  label = "Approximate Area / Location",
  required = false,
}: {
  value: GeoLocation;
  onChange: (next: GeoLocation) => void;
  label?: string;
  required?: boolean;
}) {
  const baseId = useId();
  const labelInputId = `${baseId}-label`;
  const latInputId = `${baseId}-lat`;
  const lngInputId = `${baseId}-lng`;
  const [locating, setLocating] = useState(false);

  const useCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          ...value,
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 6000 },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex-1">
          <label
            htmlFor={labelInputId}
            className="block text-sm font-medium text-slate-700"
          >
            {label}
            {required && (
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            )}
          </label>
          <input
            id={labelInputId}
            type="text"
            required={required}
            value={value.approximateLabel}
            onChange={(e) =>
              onChange({ ...value, approximateLabel: e.target.value })
            }
            placeholder="e.g., Indiranagar 100ft Road, Bengaluru (never exact home address)"
            className="input-field mt-1"
          />
        </div>
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className="btn-secondary text-xs"
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          {locating ? "Locating..." : "Use GPS"}
        </button>
      </div>

      {isGoogleMapsConfigured ? (
        <div className="h-56 w-full overflow-hidden rounded-xl border border-slate-200">
          <APIProvider apiKey={googleMapsApiKey}>
            <GoogleMap
              defaultCenter={{ lat: value.lat, lng: value.lng }}
              center={{ lat: value.lat, lng: value.lng }}
              defaultZoom={13}
              gestureHandling="greedy"
              onClick={(e) => {
                if (e.detail.latLng) {
                  onChange({
                    ...value,
                    lat: Number(e.detail.latLng.lat.toFixed(5)),
                    lng: Number(e.detail.latLng.lng.toFixed(5)),
                  });
                }
              }}
            >
              <Marker position={{ lat: value.lat, lng: value.lng }} />
            </GoogleMap>
          </APIProvider>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
          <p className="font-medium text-slate-800">
            Google Maps interactive picker standby (set GOOGLE_MAPS_API_KEY in
            .env)
          </p>
          <p className="mt-1">
            Coordinates can still be adjusted directly below or via GPS:
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={latInputId}
            className="block text-xs font-medium text-slate-600"
          >
            Latitude (approx.)
            {required && (
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            )}
          </label>
          <input
            id={latInputId}
            type="number"
            step="0.0001"
            required={required}
            value={value.lat}
            onChange={(e) =>
              onChange({ ...value, lat: Number(e.target.value) || 0 })
            }
            className="input-field mt-1 font-mono text-xs"
          />
        </div>
        <div>
          <label
            htmlFor={lngInputId}
            className="block text-xs font-medium text-slate-600"
          >
            Longitude (approx.)
            {required && (
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            )}
          </label>
          <input
            id={lngInputId}
            type="number"
            step="0.0001"
            required={required}
            value={value.lng}
            onChange={(e) =>
              onChange({ ...value, lng: Number(e.target.value) || 0 })
            }
            className="input-field mt-1 font-mono text-xs"
          />
        </div>
      </div>
    </div>
  );
}

export function ReportsMapView({
  reports,
  sightings = [],
  heightClass = "h-[480px]",
}: {
  reports: Report[];
  sightings?: Sighting[];
  heightClass?: string;
}) {
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [selectedSighting, setSelectedSighting] = useState<Sighting | null>(
    null,
  );

  const center = reports[0]?.location ||
    sightings[0]?.location || {
      lat: 12.9716,
      lng: 77.5946,
    };

  if (!isGoogleMapsConfigured) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center ${heightClass}`}
      >
        <MapPin className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-slate-900">
          Google Maps Platform Integration Ready
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-600">
          Set{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5">
            GOOGLE_MAPS_API_KEY
          </code>{" "}
          in <code className="rounded bg-slate-100 px-1 py-0.5">.env</code> to
          render interactive report and sighting pins. Showing {reports.length}{" "}
          report(s) and {sightings.length} sighting(s) in list fallback below.
        </p>
        {reports.length > 0 && (
          <div className="mt-4 grid w-full max-w-2xl grid-cols-1 gap-2 text-left sm:grid-cols-2">
            {reports.slice(0, 6).map((r) => (
              <Link
                key={r.id}
                to={`/reports/${r.id}`}
                className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs hover:border-brand-300"
              >
                <p className="font-semibold text-slate-900">{r.title}</p>
                <p className="text-slate-600">
                  {r.location.approximateLabel} ({r.location.lat.toFixed(3)},{" "}
                  {r.location.lng.toFixed(3)})
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full overflow-hidden rounded-xl border border-slate-200 ${heightClass}`}
    >
      <APIProvider apiKey={googleMapsApiKey}>
        <GoogleMap
          defaultCenter={{ lat: center.lat, lng: center.lng }}
          defaultZoom={12}
          gestureHandling="greedy"
        >
          {reports.map((report) => (
            <Marker
              key={`r-${report.id}`}
              position={{ lat: report.location.lat, lng: report.location.lng }}
              title={`${report.title} (${report.reportType})`}
              onClick={() => {
                setSelectedSighting(null);
                setSelectedReport(report);
              }}
            />
          ))}

          {sightings.map((sighting) => (
            <Marker
              key={`s-${sighting.id}`}
              position={{
                lat: sighting.location.lat,
                lng: sighting.location.lng,
              }}
              title={`Sighting near ${sighting.location.approximateLabel}`}
              label="S"
              onClick={() => {
                setSelectedReport(null);
                setSelectedSighting(sighting);
              }}
            />
          ))}

          {selectedReport && (
            <InfoWindow
              position={{
                lat: selectedReport.location.lat,
                lng: selectedReport.location.lng,
              }}
              onCloseClick={() => setSelectedReport(null)}
            >
              <div className="max-w-[220px] space-y-1.5 p-1">
                <div className="flex flex-wrap gap-1">
                  <CategoryBadge category={selectedReport.category} />
                  <ReportTypeBadge reportType={selectedReport.reportType} />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {selectedReport.title}
                </p>
                <p className="text-xs text-slate-600">
                  {selectedReport.location.approximateLabel}
                </p>
                <Link
                  to={`/reports/${selectedReport.id}`}
                  className="inline-block text-xs font-semibold text-brand-600 hover:underline"
                >
                  View report details &rarr;
                </Link>
              </div>
            </InfoWindow>
          )}

          {selectedSighting && (
            <InfoWindow
              position={{
                lat: selectedSighting.location.lat,
                lng: selectedSighting.location.lng,
              }}
              onCloseClick={() => setSelectedSighting(null)}
            >
              <div className="max-w-[220px] space-y-1.5 p-1">
                <span className="inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                  Community Sighting
                </span>
                <p className="text-xs text-slate-800">
                  {selectedSighting.description}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedSighting.location.approximateLabel}
                </p>
                <Link
                  to={`/reports/${selectedSighting.reportId}`}
                  className="inline-block text-xs font-semibold text-brand-600 hover:underline"
                >
                  Open parent report &rarr;
                </Link>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </APIProvider>
    </div>
  );
}
