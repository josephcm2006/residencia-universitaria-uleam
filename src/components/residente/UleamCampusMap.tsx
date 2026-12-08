import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';

type CategoriaCampus = 'todos' | 'residencia' | 'academico' | 'accesos' | 'servicios';

interface PuntoCampus {
  id: string;
  nombre: string;
  categoria: Exclude<CategoriaCampus, 'todos'>;
  lat: number;
  lon: number;
  descripcion: string;
  color: string;
  badge: string;
}

interface Props {
  habitacionNumero?: string;
  edificio?: string;
  piso?: string;
}

// Perímetro oficial de la Ciudadela Universitaria ULEAM (OpenStreetMap Way 851414676)
const ULEAM_POLYGON_LATLNG: [number, number][] = [
  [-0.9535763, -80.7477592],
  [-0.9537756, -80.7476751],
  [-0.9539803, -80.7475616],
  [-0.9541144, -80.7474887],
  [-0.9543841, -80.7473421],
  [-0.9546742, -80.7471788],
  [-0.9550604, -80.746901],
  [-0.95524, -80.7467519],
  [-0.9552697, -80.7467298],
  [-0.9552861, -80.7467106],
  [-0.9552756, -80.7466698],
  [-0.955259, -80.7466305],
  [-0.9552415, -80.746596],
  [-0.9552247, -80.7465846],
  [-0.9551043, -80.746386],
  [-0.9550128, -80.7462715],
  [-0.9549255, -80.7461745],
  [-0.9548791, -80.746132],
  [-0.9548048, -80.7460373],
  [-0.9547663, -80.7460598],
  [-0.9547184, -80.7460632],
  [-0.9546573, -80.7460969],
  [-0.9546522, -80.7460893],
  [-0.9546384, -80.7460686],
  [-0.9546051, -80.7460189],
  [-0.9545884, -80.745994],
  [-0.954623, -80.7459749],
  [-0.9546481, -80.7459441],
  [-0.954658, -80.7459132],
  [-0.9546804, -80.7458889],
  [-0.9547415, -80.7458551],
  [-0.9547379, -80.7457734],
  [-0.9548023, -80.7457707],
  [-0.9548038, -80.7458142],
  [-0.9548222, -80.7458038],
  [-0.9549474, -80.7457361],
  [-0.9551285, -80.7456267],
  [-0.9551297, -80.7456233],
  [-0.9549863, -80.7453975],
  [-0.9555785, -80.745017],
  [-0.9554488, -80.7447126],
  [-0.9553344, -80.7447318],
  [-0.9552586, -80.74446],
  [-0.955194, -80.7444373],
  [-0.9551205, -80.7444591],
  [-0.954895, -80.7444452],
  [-0.9549256, -80.7441924],
  [-0.9548909, -80.7441844],
  [-0.9548472, -80.7441744],
  [-0.9547736, -80.7441566],
  [-0.9546774, -80.7441339],
  [-0.9544976, -80.7440959],
  [-0.9543931, -80.7440533],
  [-0.9543648, -80.7440709],
  [-0.9543385, -80.7440619],
  [-0.9543302, -80.7440334],
  [-0.9541151, -80.7439341],
  [-0.9535076, -80.7436338],
  [-0.9535003, -80.743757],
  [-0.9531186, -80.7437212],
  [-0.9530545, -80.7437136],
  [-0.952998, -80.7437067],
  [-0.9526762, -80.7436667],
  [-0.9525386, -80.7436443],
  [-0.9523301, -80.7435989],
  [-0.9518405, -80.7434436],
  [-0.9516209, -80.7433357],
  [-0.9514214, -80.7432243],
  [-0.9509478, -80.7429253],
  [-0.9507629, -80.7427985],
  [-0.9506895, -80.7428027],
  [-0.9503272, -80.7433075],
  [-0.9501839, -80.7435375],
  [-0.9501049, -80.7436642],
  [-0.9498952, -80.7440009],
  [-0.9499844, -80.7440184],
  [-0.9499618, -80.7442719],
  [-0.9499515, -80.7446958],
  [-0.949915, -80.7449874],
  [-0.9499112, -80.7450168],
  [-0.9499075, -80.7450462],
  [-0.9499065, -80.7450539],
  [-0.9498699, -80.7453201],
  [-0.9498442, -80.7454915],
  [-0.9498257, -80.7454892],
  [-0.9498036, -80.7456717],
  [-0.9497717, -80.7459357],
  [-0.9497689, -80.7459586],
  [-0.9500448, -80.7460014],
  [-0.950597, -80.7460973],
  [-0.9506773, -80.7461122],
  [-0.9507034, -80.7461156],
  [-0.9515566, -80.7462345],
  [-0.9516162, -80.7462878],
  [-0.9516396, -80.7462612],
  [-0.9520496, -80.7466211],
  [-0.9521566, -80.7467106],
  [-0.952312, -80.7468459],
  [-0.9523799, -80.7468936],
  [-0.9528739, -80.7473257],
  [-0.9533033, -80.7477062],
  [-0.9535763, -80.7477592],
];

const FILTROS: Array<{ id: CategoriaCampus; label: string }> = [
  { id: 'todos', label: 'Todo el campus' },
  { id: 'residencia', label: 'Residencia y Bienestar' },
  { id: 'academico', label: 'Facultades y Gestión' },
  { id: 'accesos', label: 'Puertas de acceso' },
  { id: 'servicios', label: 'Deporte y Servicios' },
];

export default function UleamCampusMap({
  habitacionNumero = '101',
  edificio = 'Hotel ULEAM',
  piso = 'Piso 1',
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import('leaflet').Map | null>(null);
  const polygonRef = useRef<import('leaflet').Polygon | null>(null);
  const markersLayerRef = useRef<import('leaflet').LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, import('leaflet').Marker>>(new Map());

  const [categoria, setCategoria] = useState<CategoriaCampus>('todos');
  const [selectedId, setSelectedId] = useState<string>('hotel-uleam');
  const [mapReady, setMapReady] = useState(false);

  const puntos = useMemo<PuntoCampus[]>(
    () => [
      {
        id: 'hotel-uleam',
        nombre: `${edificio} (Tu Residencia)`,
        categoria: 'residencia',
        lat: -0.95405,
        lon: -80.74525,
        descripcion: `Habitación ${habitacionNumero} · ${piso} · Campus Matriz ULEAM`,
        color: '#BA181B',
        badge: 'Residencia',
      },
      {
        id: 'bienestar',
        nombre: 'Bienestar Universitario (DBANU)',
        categoria: 'residencia',
        lat: -0.95428,
        lon: -80.745188,
        descripcion: 'Dirección de Bienestar, Admisión y Nivelación Universitaria',
        color: '#DC2626',
        badge: 'Bienestar',
      },
      {
        id: 'rectorado',
        nombre: 'Rectorado y Secretaría General',
        categoria: 'academico',
        lat: -0.954664,
        lon: -80.745153,
        descripcion: 'Edificio administrativo central y Secretaría General',
        color: '#1D4ED8',
        badge: 'Gestión',
      },
      {
        id: 'paraninfo',
        nombre: 'Paraninfo Alfonso Aguilar Ruilova',
        categoria: 'academico',
        lat: -0.954464,
        lon: -80.74658,
        descripcion: 'Auditorio principal de actos académicos e institucionales',
        color: '#1D4ED8',
        badge: 'Auditorio',
      },
      {
        id: 'idiomas',
        nombre: 'Instituto de Idiomas',
        categoria: 'academico',
        lat: -0.952973,
        lon: -80.744253,
        descripcion: 'Centro de enseñanza de idiomas ULEAM',
        color: '#2563EB',
        badge: 'Académico',
      },
      {
        id: 'salud',
        nombre: 'Decanato de Ciencias de la Salud',
        categoria: 'academico',
        lat: -0.95168,
        lon: -80.744341,
        descripcion: 'Área de Ciencias de la Salud, Enfermería y Odontología',
        color: '#2563EB',
        badge: 'Facultad',
      },
      {
        id: 'industrial',
        nombre: 'Facultad de Ingeniería e Industria',
        categoria: 'academico',
        lat: -0.951155,
        lon: -80.74608,
        descripcion: 'Sector norte · Ingenierías y Ciencias Técnicas',
        color: '#2563EB',
        badge: 'Facultad',
      },
      {
        id: 'diit',
        nombre: 'Dirección de Informática (DIIT)',
        categoria: 'academico',
        lat: -0.950762,
        lon: -80.742925,
        descripcion: 'Dirección de Informática e Innovación Tecnológica',
        color: '#2563EB',
        badge: 'Tecnología',
      },
      {
        id: 'investigacion',
        nombre: 'Vicerrectorado de Investigación',
        categoria: 'academico',
        lat: -0.953137,
        lon: -80.747452,
        descripcion: 'Sector oeste · Investigación y Posgrado',
        color: '#2563EB',
        badge: 'Gestión',
      },
      {
        id: 'estadio',
        nombre: 'Estadio Universitario',
        categoria: 'servicios',
        lat: -0.952652,
        lon: -80.745601,
        descripcion: 'Complejo deportivo y pista atlética del campus',
        color: '#15803D',
        badge: 'Deporte',
      },
      {
        id: 'plaza-centenario',
        nombre: 'Plaza Cultural Centenario',
        categoria: 'servicios',
        lat: -0.954548,
        lon: -80.745448,
        descripcion: 'Espacio cultural y punto de encuentro estudiantil',
        color: '#059669',
        badge: 'Cultura',
      },
      {
        id: 'agromarket',
        nombre: 'Agro Market ULEAM',
        categoria: 'servicios',
        lat: -0.952251,
        lon: -80.745101,
        descripcion: 'Punto de abastecimiento dentro de la ciudadela universitaria',
        color: '#15803D',
        badge: 'Servicio',
      },
      {
        id: 'puerta-1',
        nombre: 'Puerta 1 (Acceso Principal)',
        categoria: 'accesos',
        lat: -0.95468,
        lon: -80.745862,
        descripcion: 'Acceso principal · Av. Circunvalación / Calle 12',
        color: '#D97706',
        badge: 'Acceso',
      },
      {
        id: 'puerta-2',
        nombre: 'Puerta 2',
        categoria: 'accesos',
        lat: -0.952998,
        lon: -80.743707,
        descripcion: 'Acceso sector este · Vía Circunvalación',
        color: '#D97706',
        badge: 'Acceso',
      },
      {
        id: 'puerta-3',
        nombre: 'Puerta 3',
        categoria: 'accesos',
        lat: -0.950524,
        lon: -80.74607,
        descripcion: 'Acceso sector norte · Av. Universitaria',
        color: '#D97706',
        badge: 'Acceso',
      },
      {
        id: 'puerta-4',
        nombre: 'Puerta 4',
        categoria: 'accesos',
        lat: -0.954891,
        lon: -80.744184,
        descripcion: 'Acceso sureste · Sector Auditorio Horacio Hidrovo',
        color: '#D97706',
        badge: 'Acceso',
      },
    ],
    [edificio, habitacionNumero, piso]
  );

  const puntosFiltrados = useMemo(
    () => (categoria === 'todos' ? puntos : puntos.filter((p) => p.categoria === categoria)),
    [puntos, categoria]
  );

  // Inicializa el mapa Leaflet en el navegador
  useEffect(() => {
    let active = true;
    let mapInstance: import('leaflet').Map | null = null;

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = (await import('leaflet')).default;
      if (!active || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [-0.9526074, -80.745374],
        zoom: 16,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      const campusPolygon = L.polygon(ULEAM_POLYGON_LATLNG, {
        color: '#BA181B',
        weight: 2.5,
        opacity: 0.85,
        fillColor: '#BA181B',
        fillOpacity: 0.06,
        dashArray: '6 4',
      })
        .addTo(map)
        .bindPopup(
          '<strong>Universidad Laica Eloy Alfaro de Manabí (ULEAM)</strong><br/>Ciudadela Universitaria · Campus Matriz Manta'
        );

      const markersLayer = L.layerGroup().addTo(map);

      map.fitBounds(campusPolygon.getBounds(), { padding: [22, 22] });

      mapInstance = map;
      mapInstanceRef.current = map;
      polygonRef.current = campusPolygon;
      markersLayerRef.current = markersLayer;
      setMapReady(true);
    }

    initMap();

    return () => {
      active = false;
      if (mapInstance) {
        mapInstance.remove();
        mapInstanceRef.current = null;
        polygonRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  // Sincroniza los marcadores visibles según la categoría elegida
  useEffect(() => {
    if (!mapReady || !markersLayerRef.current) return;
    let cancelled = false;

    async function renderMarkers() {
      const L = (await import('leaflet')).default;
      const layer = markersLayerRef.current;
      if (cancelled || !layer) return;

      layer.clearLayers();
      markersByIdRef.current.clear();

      for (const punto of puntosFiltrados) {
        const isResidence = punto.id === 'hotel-uleam';
        const size = isResidence ? 18 : 13;
        const icon = L.divIcon({
          className: 'uleam-map-pin-wrapper',
          html: `<span class="uleam-map-pin ${isResidence ? 'is-residence' : ''}" style="background:${punto.color};width:${size}px;height:${size}px;"></span>`,
          iconSize: [size + 8, size + 8],
          iconAnchor: [(size + 8) / 2, (size + 8) / 2],
          popupAnchor: [0, -10],
        });

        const marker = L.marker([punto.lat, punto.lon], { icon }).bindPopup(
          `<div style="min-width:190px;font-family:Inter,system-ui,sans-serif;">
            <span style="display:inline-block;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${punto.color};margin-bottom:3px;">${punto.badge}</span>
            <strong style="display:block;font-size:13px;color:#0F172A;margin-bottom:4px;">${punto.nombre}</strong>
            <span style="font-size:12px;color:#475569;line-height:1.4;display:block;">${punto.descripcion}</span>
          </div>`
        );

        marker.on('click', () => setSelectedId(punto.id));
        marker.addTo(layer);
        markersByIdRef.current.set(punto.id, marker);
      }
    }

    renderMarkers();

    return () => {
      cancelled = true;
    };
  }, [mapReady, puntosFiltrados]);

  const focusPoint = (punto: PuntoCampus) => {
    setSelectedId(punto.id);
    const map = mapInstanceRef.current;
    if (!map) return;

    map.flyTo([punto.lat, punto.lon], 18, { duration: 0.55 });
    const marker = markersByIdRef.current.get(punto.id);
    if (marker) {
      window.setTimeout(() => marker.openPopup(), 320);
    }
  };

  const fitAllCampus = () => {
    const map = mapInstanceRef.current;
    const polygon = polygonRef.current;
    if (map && polygon) {
      map.fitBounds(polygon.getBounds(), { padding: [22, 22] });
    }
  };

  const focusResidence = () => {
    if (categoria !== 'todos' && categoria !== 'residencia') {
      setCategoria('todos');
    }
    const hotel = puntos.find((p) => p.id === 'hotel-uleam');
    if (hotel) focusPoint(hotel);
  };

  return (
    <section className="campus-map-card" aria-label="Mapa del Campus Universitario ULEAM">
      <div className="campus-map-header">
        <div>
          <span className="campus-map-kicker">GEOLOCALIZACIÓN DEL CAMPUS · OPENSTREETMAP</span>
          <h3>Mapa de la Ciudadela Universitaria ULEAM (Manta)</h3>
          <p>
            Explora el perímetro oficial del Campus Matriz, tus accesos peatonales, facultades y la ubicación de tu residencia en <strong>{edificio}</strong>.
          </p>
        </div>

        <div className="campus-map-actions">
          <button type="button" className="map-action-btn" onClick={fitAllCampus}>
            Toda la ULEAM
          </button>
          <button type="button" className="map-action-btn primary" onClick={focusResidence}>
            Ubicar mi residencia
          </button>
        </div>
      </div>

      <div className="campus-map-filters" role="tablist" aria-label="Filtrar lugares del campus">
        {FILTROS.map((filtro) => (
          <button
            key={filtro.id}
            type="button"
            role="tab"
            aria-selected={categoria === filtro.id}
            className={`map-filter-chip ${categoria === filtro.id ? 'active' : ''}`}
            onClick={() => setCategoria(filtro.id)}
          >
            {filtro.label}
          </button>
        ))}
      </div>

      <div className="campus-map-body">
        <div className="campus-map-viewport" ref={mapContainerRef} />

        <aside className="campus-map-directory" aria-label="Puntos de interés de la ULEAM">
          <div className="directory-head">
            <strong>Puntos del Campus ({puntosFiltrados.length})</strong>
            <span>Haz clic para enfocar</span>
          </div>

          <div className="directory-list">
            {puntosFiltrados.map((punto) => (
              <button
                key={punto.id}
                type="button"
                className={`directory-item ${selectedId === punto.id ? 'selected' : ''}`}
                onClick={() => focusPoint(punto)}
              >
                <span className="directory-dot" style={{ backgroundColor: punto.color }} aria-hidden="true" />
                <div className="directory-text">
                  <strong>{punto.nombre}</strong>
                  <span>{punto.descripcion}</span>
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
