"use client";

import { useState, type ReactNode } from "react";

interface Coords {
  latitude: number;
  longitude: number;
}

export function LocationPicker(): ReactNode {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [message, setMessage] = useState("Location is optional and only sent if you add it.");

  function requestLocation(): void {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setMessage("This browser does not expose geolocation. Enter a place name instead.");
      return;
    }
    setMessage("Requesting your location. Your browser will ask for permission.");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          latitude: Number(position.coords.latitude.toFixed(5)),
          longitude: Number(position.coords.longitude.toFixed(5)),
        });
        setMessage("Device coordinates added. They are self-reported, so they stay unverified.");
      },
      () => {
        setCoords(null);
        setMessage("Location was not shared. Enter a place name instead.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <fieldset className="rounded border border-slate-300 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-800">
        Location (optional)
      </legend>
      <label className="block text-xs font-medium text-slate-700" htmlFor="placeName">
        Place name or landmark
      </label>
      <input
        id="placeName"
        name="placeName"
        maxLength={200}
        className="mt-1 w-full rounded border border-slate-400 px-2 py-1 text-sm"
        placeholder="e.g. bus stand, Ward 4"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={requestLocation}
          className="rounded border border-slate-400 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
        >
          Use my current location
        </button>
        <p role="status" aria-live="polite" className="text-xs text-slate-600">
          {message}
        </p>
      </div>
      {coords ? (
        <>
          <input type="hidden" name="latitude" value={coords.latitude} />
          <input type="hidden" name="longitude" value={coords.longitude} />
          <p className="mt-2 text-xs text-slate-600">
            Coordinates: {coords.latitude}, {coords.longitude}
          </p>
        </>
      ) : null}
    </fieldset>
  );
}
