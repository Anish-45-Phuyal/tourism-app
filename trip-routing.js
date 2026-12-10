export async function routedLegs(base, points) {
  return (await routedJourney(base,points))?.legs ?? null;
}

export async function routedJourney(base, points, showPath = false) {
  if (!base) return null;
  const coordinates = points.map(({lat,lon}) => lon.toFixed(6) + ',' + lat.toFixed(6)).join(';');
  try {
    const url = new URL(base.replace(/\/$/,'') + '/route/v1/driving/' + coordinates);
    url.searchParams.set('overview',showPath ? 'simplified' : 'false');
    if (showPath) url.searchParams.set('geometries','geojson');
    url.searchParams.set('radiuses',points.map(() => '500').join(';'));
    const response = await fetch(url,{ signal:AbortSignal.timeout(5000),redirect:'error' });
    if (!response.ok) return null;
    const result = await response.json();
    const legs = result.routes?.[0]?.legs;
    if (result.code !== 'Ok' || legs?.length !== points.length - 1 ||
        !legs.every(leg => Number.isFinite(leg.distance) && leg.distance >= 0 &&
          Number.isFinite(leg.duration) && leg.duration >= 0)) return null;
    const geometry = result.routes[0].geometry?.coordinates;
    const path = showPath && Array.isArray(geometry) && geometry.length <= 6000 &&
      geometry.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) ?
      geometry.map(([lon,lat]) => ({lat,lon})) : null;
    return {legs:legs.map(leg => ({km:leg.distance / 1000,minutes:Math.round(leg.duration / 60)})),path};
  } catch {
    return null;
  }
}
