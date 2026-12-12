import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MarkerClusterGroup } from "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";

const RIYADH = [24.7136, 46.6753];
const FONT = "font:700 12px Cairo,sans-serif";

/**
 * كل نقطة = مطعم/مندوب/لوكيشن (والرقم جواها عدد الطلبات).
 * النقط القريبة من بعض بتتجمع في دايرة بعدد العناصر؛ دوس عليها تقرّب وتفصل كل واحد على مكانه.
 */
export default function QueryMap({ markers, onShowInTable, focusKey }) {
  const el = useRef(null);
  const map = useRef(null);
  const cluster = useRef(null);
  const byKey = useRef({});

  useEffect(() => {
    map.current = L.map(el.current, { scrollWheelZoom: true }).setView(RIYADH, 10);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map.current);

    cluster.current = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 55,
      spiderfyOnMaxZoom: true, // نفس المكان بالظبط: بيفردهم حوالين النقطة
      iconCreateFunction: (c) => {
        const n = c.getChildCount();
        const size = n < 10 ? 38 : n < 50 ? 46 : 54;
        return L.divIcon({
          className: "",
          iconSize: [size, size],
          html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:#1f5a1a;color:#fff;border:3px solid #fff;box-shadow:0 1px 6px #0007;display:grid;place-items:center;${FONT};font-size:14px" title="${n} على بعض">${n}</div>`,
        });
      },
    });
    map.current.addLayer(cluster.current);
    return () => {
      map.current.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    cluster.current.clearLayers();
    byKey.current = {};
    const pts = (markers || []).filter((m) => m.lat != null && m.lng != null && !isNaN(+m.lat) && !isNaN(+m.lng));
    const max = Math.max(1, ...pts.map((m) => Number(m.count) || 0));
    const layers = pts.map((m) => {
      const r = Number(m.count) || 0;
      const t = r / max;
      // الطلبات: قليل → كتير = أخضر → برتقالي → أحمر
      const color = t < 0.34 ? "#3c7935" : t < 0.67 ? "#d97706" : "#dc2626";
      const icon = L.divIcon({
        className: "",
        iconSize: [30, 38],
        iconAnchor: [15, 38],
        popupAnchor: [0, -34],
        html: `<div style="position:relative;width:30px;height:38px"><div style="width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 1px 4px #0006"></div><span style="position:absolute;top:0;left:0;width:30px;height:30px;display:grid;place-items:center;color:#fff;${FONT}">${r}</span></div>`,
      });
      const marker = L.marker([+m.lat, +m.lng], { icon, title: m.title || "" });

      const box = document.createElement("div");
      box.dir = "rtl";
      box.style.fontFamily = "Cairo, sans-serif";
      const title = document.createElement("b");
      title.textContent = m.title || "";
      const sub = document.createElement("div");
      sub.textContent = m.subtitle || "";
      const btn = document.createElement("button");
      btn.textContent = "عرض في الجدول";
      btn.style.cssText = "margin-top:6px;padding:3px 10px;border-radius:8px;background:#3c7935;color:#fff;border:0;cursor:pointer;font-size:11px";
      btn.onclick = () => onShowInTable?.(m);
      box.append(title, sub, btn);
      marker.bindPopup(box);
      marker.bindTooltip(m.title || "", { direction: "top", offset: [0, -34] });
      byKey.current[String(m.key)] = marker;
      return marker;
    });
    cluster.current.addLayers(layers);
    if (pts.length) map.current.fitBounds(L.latLngBounds(pts.map((m) => [+m.lat, +m.lng])), { padding: [40, 40], maxZoom: 15 });
    else map.current.setView(RIYADH, 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  useEffect(() => {
    const m = focusKey != null ? byKey.current[String(focusKey)] : null;
    if (m) cluster.current.zoomToShowLayer(m, () => m.openPopup());
  }, [focusKey, markers]);

  return <div ref={el} className="h-[460px] w-full rounded-xl border border-border/60 z-0" dir="ltr" />;
}
