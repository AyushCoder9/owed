import type { Airport } from "@owed/core";

const a = (code: string, city: string, country: string, lat: number, lon: number): Airport => ({
  code,
  city,
  country,
  lat,
  lon,
});
export const DEL = a("DEL", "Delhi", "IN", 28.5562, 77.1);
export const BOM = a("BOM", "Mumbai", "IN", 19.0896, 72.8656);
export const CDG = a("CDG", "Paris", "FR", 49.0097, 2.5479);
export const FRA = a("FRA", "Frankfurt", "DE", 50.0379, 8.5622);
export const ATH = a("ATH", "Athens", "GR", 37.9364, 23.9445);
export const IST = a("IST", "Istanbul", "TR", 41.2753, 28.7519);
export const JFK = a("JFK", "New York", "US", 40.6413, -73.7781);
export const LAX = a("LAX", "Los Angeles", "US", 33.9416, -118.4085);
export const DXB = a("DXB", "Dubai", "AE", 25.2532, 55.3657);
