export async function routedLegs(base, points) {
  return (await routedJourney(base,points))?.legs ?? null;
}

function readSteps(steps) {
  if (!Array.isArray(steps)) return [];
  return steps.flatMap(step => {
    const maneuver = step?.maneuver;
    const location = maneuver?.location;
    if (!Array.isArray(location) || location.length !== 2 || !location.every(Number.isFinite) ||
        typeof maneuver.type !== 'string' || !Number.isFinite(step.distance) || step.distance < 0 ||
        !Number.isFinite(step.duration) || step.duration < 0) return [];
    return [{
      lat:location[1],lon:location[0],type:maneuver.type,modifier:maneuver.modifier,
      exit:Number.isSafeInteger(maneuver.exit) && maneuver.exit > 0 ? maneuver.exit : undefined,
      road:typeof step.name === 'string' ? step.name.slice(0,160) : '',
      km:step.distance / 1000,minutes:Math.round(step.duration / 60)
    }];
  });
}

function readRoute(route, legCount, showPath) {
  const legs = route?.legs;
  if (!Array.isArray(legs) || legs.length !== legCount ||
      !legs.every(leg => Number.isFinite(leg?.distance) && leg.distance >= 0 &&
        Number.isFinite(leg.duration) && leg.duration >= 0)) return null;
  const geometry = route.geometry?.coordinates;
  const path = showPath && Array.isArray(geometry) && geometry.length >= 2 && geometry.length <= 6000 &&
    geometry.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
      Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90) ?
    geometry.map(([lon,lat]) => ({lat,lon})) : null;
  return {legs:legs.map(leg => ({km:leg.distance / 1000,minutes:Math.round(leg.duration / 60)})),path,
    ...(showPath ? {steps:legs.flatMap(leg => readSteps(leg.steps))} : {})};
}

export async function routedJourney(base, points, showPath = false, compare = false) {
  if (!base) return null;
  const compareRoutes = compare && showPath && points.length === 2;
  const coordinates = points.map(({lat,lon}) => lon.toFixed(6) + ',' + lat.toFixed(6)).join(';');
  try {
    const url = new URL(base.replace(/\/$/,'') + '/route/v1/driving/' + coordinates);
    url.searchParams.set('overview',showPath ? 'simplified' : 'false');
    if (showPath) {
      url.searchParams.set('geometries','geojson');
      url.searchParams.set('steps','true');
    }
    if (compareRoutes) url.searchParams.set('alternatives','2');
    url.searchParams.set('radiuses',points.map(() => '500').join(';'));
    const response = await fetch(url,{ signal:AbortSignal.timeout(5000),redirect:'error' });
    if (!response.ok) return null;
    const result = await response.json();
    if (result.code !== 'Ok' || !Array.isArray(result.routes)) return null;
    const primary = readRoute(result.routes[0],points.length - 1,showPath);
    if (!primary || !compareRoutes) return primary;
    const alternatives = result.routes.slice(1,3).map(route => readRoute(route,1,true)).filter(route => route?.path);
    return {...primary,alternatives};
  } catch {
    return null;
  }
}
