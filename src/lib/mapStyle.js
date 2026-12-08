// QLOCKIT Google map style (passed to MapView `customMapStyle`).
// Clear roads, bold locality names, landmarks and transit kept; shop and restaurant
// icons are toned down so Qlockit partner pins stand out.
export const qlockitMapStyle = [
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#F4F2EE' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#EEF1EA' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#AADAFF' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#CDEBC8' }] },
  { featureType: 'poi.business', elementType: 'labels.icon', stylers: [{ saturation: -100 }, { lightness: 35 }] },
  { featureType: 'poi.business', elementType: 'labels.text.fill', stylers: [{ color: '#9AA0A8' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#6B6F78' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#FDE293' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#F2C94C' }] },
  { featureType: 'road.arterial', elementType: 'geometry.fill', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.local', elementType: 'geometry.fill', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#5F6368' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#202124' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels.text.fill', stylers: [{ color: '#3C4043' }] },
  { featureType: 'transit.station', elementType: 'labels.icon', stylers: [{ visibility: 'on' }] },
];
