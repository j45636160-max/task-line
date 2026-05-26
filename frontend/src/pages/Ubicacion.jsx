import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const LAT = 18.507442
const LNG = -69.8877147
const streetViewUrl = `https://www.google.com/maps?q=&layer=c&cbll=${LAT},${LNG}`
const direccionesUrl = `https://www.google.com/maps/dir/?api=1&destination=${LAT},${LNG}`

export default function Ubicacion() {
  const mapaRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const [satelite, setSatelite] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (mapInstanceRef.current) return

    const map = L.map(mapaRef.current, { zoomControl: false }).setView([LAT, LNG], 18)
    mapInstanceRef.current = map

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    L.circle([LAT, LNG], {
      color: '#1C2B2A',
      fillColor: '#1C2B2A',
      fillOpacity: 0.15,
      weight: 2,
      radius: 60,
    }).addTo(map)

    const icono = L.divIcon({
      html: `
        <div style="
          background: #1C2B2A;
          color: white;
          padding: 5px 10px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          position: relative;
        ">
          ?? TaskLine
          <div style="
            position: absolute;
            bottom: -6px;
            left: 50%;
            transform: translateX(-50%);
            width: 0; height: 0;
            border-left: 6px solid transparent;
            border-right: 6px solid transparent;
            border-top: 6px solid #1C2B2A;
          "></div>
        </div>
      `,
      className: '',
      iconSize: [80, 36],
      iconAnchor: [40, 42],
    })

    L.marker([LAT, LNG], { icon: icono })
      .addTo(map)
      .bindPopup(`
        <div style="font-family: sans-serif; min-width: 180px;">
          <b style="font-size: 13px;">Instituto Politecnico Parroquial Santa Ana</b><br/>
          <span style="font-size: 12px; color: #3D5250;">C. Barney N. Morgan 1, Santo Domingo</span><br/>
          <span style="font-size: 12px; color: #3D5250;">?? 809-684-4106</span>
        </div>
      `)

    L.control.zoom({ position: 'bottomright' }).addTo(map)
  }, [])

  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map) return

    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) map.removeLayer(layer)
    })

    if (satelite) {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: '© Esri',
        maxZoom: 19,
      }).addTo(map)
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map)
    }
  }, [satelite])

  return (
    <div className="flex flex-col h-screen font-sans">
      <div className="bg-[#1C2B2A] px-4 py-3 flex items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="text-white/70 hover:text-white transition-colors p-1"
            title="Volver"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </button>

          <div className="bg-white/15 rounded-full p-1.5">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="white">
              <path d="M8 1.5C5.79 1.5 4 3.29 4 5.5c0 3.19 4 9 4 9s4-5.81 4-9c0-2.21-1.79-4-4-4zm0 5.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
            </svg>
          </div>

          <div>
            <p className="text-white font-semibold text-sm leading-tight">Instituto Politecnico Parroquial Santa Ana</p>
            <p className="text-white/60 text-xs">C. Barney N. Morgan 1, Santo Domingo</p>
          </div>
        </div>

        <div className="flex gap-1 bg-white/10 rounded-lg p-1 shrink-0">
          <button onClick={() => setSatelite(false)} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${!satelite ? 'bg-white text-[#1C2B2A]' : 'text-white/70 hover:text-white'}`}>Mapa</button>
          <button onClick={() => setSatelite(true)} className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${satelite ? 'bg-white text-[#1C2B2A]' : 'text-white/70 hover:text-white'}`}>Satelite</button>
        </div>
      </div>

      <div ref={mapaRef} className="flex-1" />

      <div className="bg-white border-t border-gray-200 px-4 pt-4 pb-5 shadow-lg">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-800 leading-snug">Instituto Politecnico Parroquial Santa Ana</h2>
            <p className="text-xs text-gray-500 mt-0.5">Centro educativo tecnico - Santo Domingo</p>
          </div>
          <span className="bg-[#E4F6F3] text-[#1C2B2A] text-xs font-medium px-2.5 py-1 rounded-full shrink-0">Abierto</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mb-4">
          <div className="flex items-center gap-1.5">C. Barney N. Morgan 1</div>
          <div className="flex items-center gap-1.5">+1 809-684-4106</div>
          <div className="flex items-center gap-1.5">Lun-Vie 7:30 AM - 3:30 PM</div>
          <div className="flex items-center gap-1.5">Sab-Dom Cerrado</div>
        </div>

        <div className="flex gap-2">
          <button onClick={() => window.open(streetViewUrl, '_blank')} className="flex-1 bg-[#1C2B2A] text-white text-xs font-medium py-2.5 rounded-lg text-center transition-colors">Street View</button>
          <button onClick={() => window.open(direccionesUrl, '_blank')} className="flex-1 border border-[#1C2B2A] text-[#1C2B2A] text-xs font-medium py-2.5 rounded-lg text-center hover:bg-[#E4F6F3] transition-colors">Como llegar</button>
        </div>
      </div>
    </div>
  )
}

