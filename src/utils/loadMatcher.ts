import type { CargoListing, LoadMatchResult, Trip, Truck } from '../types/fleet';

const CITY_REGION: Record<string, string> = {
  delhi: 'North',
  ncr: 'North',
  gurgaon: 'North',
  gurugram: 'North',
  noida: 'North',
  jaipur: 'North',
  chandigarh: 'North',
  ludhiana: 'North',
  lucknow: 'North',
  kanpur: 'North',
  mumbai: 'West',
  pune: 'West',
  ahmedabad: 'West',
  surat: 'West',
  vadodara: 'West',
  nagpur: 'West',
  indore: 'West',
  bengaluru: 'South',
  bangalore: 'South',
  chennai: 'South',
  hyderabad: 'South',
  kochi: 'South',
  coimbatore: 'South',
  visakhapatnam: 'South',
  kolkata: 'East',
  patna: 'East',
  bhubaneswar: 'East',
  guwahati: 'East',
  ranchi: 'East',
};

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function getCityToken(location: string): string {
  return normalizeText(location).split(',')[0].trim();
}

export function getCityCoords(location: string): { lat: number; lng: number } {
  const token = getCityToken(location);
  const coords: Record<string, { lat: number; lng: number }> = {
    delhi: { lat: 28.6139, lng: 77.209 },
    ncr: { lat: 28.6139, lng: 77.209 },
    gurugram: { lat: 28.4595, lng: 77.0266 },
    gurgaon: { lat: 28.4595, lng: 77.0266 },
    jaipur: { lat: 26.9124, lng: 75.7873 },
    mumbai: { lat: 19.076, lng: 72.8777 },
    pune: { lat: 18.5204, lng: 73.8567 },
    ahmedabad: { lat: 23.0225, lng: 72.5714 },
    surat: { lat: 21.1702, lng: 72.8311 },
    bengaluru: { lat: 12.9716, lng: 77.5946 },
    bangalore: { lat: 12.9716, lng: 77.5946 },
    chennai: { lat: 13.0827, lng: 80.2707 },
    hyderabad: { lat: 17.385, lng: 78.4867 },
    kolkata: { lat: 22.5726, lng: 88.3639 },
    nagpur: { lat: 21.1458, lng: 79.0882 },
    indore: { lat: 22.7196, lng: 75.8577 },
    lucknow: { lat: 26.8467, lng: 80.9462 },
    chandigarh: { lat: 30.7333, lng: 76.7794 },
  };
  return coords[token] ?? { lat: 22.5, lng: 78.9 };
}

/**
 * Rule-based intelligent load & return-load matcher.
 * Designed so an ML/LLM scoring engine can plug into the same contract later.
 */
export function calculateLoadMatch(
  truck: Truck,
  listing: CargoListing,
  trips: Trip[] = []
): LoadMatchResult {
  let score = 0;
  const reasons: string[] = [];
  let isReturnLoad = false;

  const truckCity = getCityToken(truck.currentLocation);
  const pickupCity = getCityToken(listing.pickupLocation);
  const deliveryCity = getCityToken(listing.deliveryLocation);

  // Check active or recently completed trip for return-corridor detection
  const truckTrip = trips.find(
    (t) =>
      t.truckId === truck.id &&
      (t.status === 'in_transit' || t.status === 'picked_up' || t.status === 'scheduled' || t.status === 'delivered')
  );

  const inboundDestination = truckTrip ? getCityToken(truckTrip.destination) : '';
  const inboundOrigin = truckTrip ? getCityToken(truckTrip.origin) : '';

  if (inboundDestination && inboundDestination === pickupCity && inboundOrigin === deliveryCity) {
    score += 42;
    isReturnLoad = true;
    reasons.push(
      `Direct return-load corridor (${listing.pickupLocation} → ${listing.deliveryLocation}) eliminates empty backhaul after ${truck.registrationNumber} completes ${truckTrip?.origin} → ${truckTrip?.destination}`
    );
  } else if (inboundDestination && inboundDestination === pickupCity) {
    score += 34;
    isReturnLoad = true;
    reasons.push(
      `Pickup at ${listing.pickupLocation} aligns with ${truck.registrationNumber}'s inbound drop-off destination`
    );
  } else if (truckCity === pickupCity) {
    score += 32;
    reasons.push(`Truck currently positioned at ${truck.currentLocation} near pickup hub`);
  } else if (CITY_REGION[truckCity] && CITY_REGION[truckCity] === CITY_REGION[pickupCity]) {
    score += 18;
    reasons.push(`Same regional zone (${CITY_REGION[pickupCity]} India) reduces deadhead positioning`);
  } else {
    score += 6;
    reasons.push(`Cross-region repositioning required from ${truck.currentLocation} to ${listing.pickupLocation}`);
  }

  // Vehicle type match (up to 25 pts)
  const truckTypeNorm = normalizeText(truck.truckType);
  const reqTypeNorm = normalizeText(listing.requiredTruckType);
  if (truckTypeNorm === reqTypeNorm) {
    score += 25;
    reasons.push(`Exact vehicle match (${truck.truckType})`);
  } else if (
    (truckTypeNorm.includes('container') && reqTypeNorm.includes('container')) ||
    (truckTypeNorm.includes('open') && reqTypeNorm.includes('open')) ||
    (truckTypeNorm.includes('trailer') && reqTypeNorm.includes('trailer')) ||
    (truckTypeNorm.includes('reefer') && reqTypeNorm.includes('reefer'))
  ) {
    score += 19;
    reasons.push(`Compatible body class (${truck.truckType} for ${listing.requiredTruckType})`);
  } else {
    score += 7;
  }

  // Capacity fit (up to 20 pts)
  if (truck.capacityTons >= listing.weightTons) {
    const utilization = listing.weightTons / truck.capacityTons;
    if (utilization >= 0.7) {
      score += 20;
      reasons.push(`Optimal payload utilization (${listing.weightTons}T / ${truck.capacityTons}T)`);
    } else {
      score += 14;
      reasons.push(`Capacity fits payload (${listing.weightTons}T within ${truck.capacityTons}T limit)`);
    }
  } else {
    score = Math.max(10, score - 25);
    reasons.push(`Under-capacity warning: payload ${listing.weightTons}T exceeds ${truck.capacityTons}T limit`);
  }

  // Availability & pickup date alignment (up to 13 pts)
  if (truck.availabilityStatus === 'Available') {
    score += 13;
    reasons.push(`Truck is Ready / Available for ${listing.pickupDate}`);
  } else if (truck.availabilityStatus === 'On Trip' && isReturnLoad) {
    score += 11;
    reasons.push(`Scheduled to clear current leg in time for ${listing.pickupDate} return pickup`);
  } else if (truck.availabilityStatus === 'Maintenance') {
    score = Math.max(5, score - 20);
    reasons.push('Currently under maintenance — verify workshop clearance before bidding');
  } else {
    score += 4;
  }

  const clampedScore = Math.max(5, Math.min(99, Math.round(score)));

  return {
    listing,
    truck,
    score: clampedScore,
    isReturnLoad,
    reasons,
  };
}

export function findBestMatchesForFleet(
  trucks: Truck[],
  listings: CargoListing[],
  trips: Trip[] = []
): LoadMatchResult[] {
  const openListings = listings.filter((l) => l.status === 'open');
  const results: LoadMatchResult[] = [];

  for (const listing of openListings) {
    let bestForListing: LoadMatchResult | null = null;
    for (const truck of trucks) {
      if (truck.availabilityStatus === 'Inactive') continue;
      const candidate = calculateLoadMatch(truck, listing, trips);
      if (!bestForListing || candidate.score > bestForListing.score) {
        bestForListing = candidate;
      }
    }
    if (bestForListing) {
      results.push(bestForListing);
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
