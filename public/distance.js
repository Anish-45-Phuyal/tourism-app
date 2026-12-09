export function distance(lat, lon, place) {
  const radians = Math.PI / 180;
  const a = Math.sin((place.lat - lat) * radians / 2) ** 2 +
    Math.cos(lat * radians) * Math.cos(place.lat * radians) * Math.sin((place.lon - lon) * radians / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(a, 1)));
}

export function directionsUrl(place, origin, travelMode) {
  const coordinates = point => point.lat + ',' + point.lon;
  const params = new URLSearchParams({ api:'1',destination:coordinates(place) });
  if (origin) params.set('origin',coordinates(origin));
  if (travelMode) params.set('travelmode',travelMode);
  return 'https://www.google.com/maps/dir/?' + params;
}
