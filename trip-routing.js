export async function routedLegs(base, points) {
  if (!base) return null;
  const coordinates = points.map(({lat,lon}) => lon.toFixed(6) + ',' + lat.toFixed(6)).join(';');
  try {
    const url = new URL(base.replace(/\/$/,'') + '/route/v1/driving/' + coordinates);
    url.searchParams.set('overview','false');
    url.searchParams.set('radiuses',points.map(() => '500').join(';'));
    const response = await fetch(url,{ signal:AbortSignal.timeout(5000),redirect:'error' });
    if (!response.ok) return null;
    const result = await response.json();
    const legs = result.routes?.[0]?.legs;
    if (result.code !== 'Ok' || legs?.length !== points.length - 1 ||
        !legs.every(leg => Number.isFinite(leg.distance) && leg.distance >= 0 &&
          Number.isFinite(leg.duration) && leg.duration >= 0)) return null;
    return legs.map(leg => ({km:leg.distance / 1000,minutes:Math.round(leg.duration / 60)}));
  } catch {
    return null;
  }
}
