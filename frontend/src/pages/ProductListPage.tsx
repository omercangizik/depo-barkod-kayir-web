import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert } from "../components/Alert";
import { useDebounce } from "../hooks/useDebounce";
import { apiClient, getErrorMessage } from "../services/api";
import type { Product } from "../types/product";

export function ProductListPage() {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 150);
  const [category, setCategory] = useState("");
  const [region, setRegion] = useState("");
  const [incomplete, setIncomplete] = useState(false);
  const [items, setItems] = useState<Product[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia("(max-width: 1023px)").matches);
  const navigate = useNavigate();

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const updateViewport = () => setIsMobile(media.matches);
    media.addEventListener("change", updateViewport);
    return () => media.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError("");
    apiClient
      .products({ all: true })
      .then((res) => {
        if (ignore) return;
        setItems(res.data.data.items);
      })
      .catch((err) => {
        if (!ignore) {
          setItems([]);
          setError(getErrorMessage(err));
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const categories = useMemo(
    () => [...new Set(items.map((product) => product.anaKategori.trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "tr-TR")),
    [items],
  );
  const regions = useMemo(
    () => [...new Set(items.map((product) => product.rafKonum.trim().split(/\s*[-/]\s*/, 1)[0]?.trim()).filter((value): value is string => Boolean(value)))]
      .sort((a, b) => a.localeCompare(b, "tr-TR", { numeric: true })),
    [items],
  );
  const filteredItems = useMemo(() => {
    const normalizedSearch = debounced.trim().toLocaleLowerCase("tr-TR");
    return items.filter((product) => {
      if (category && product.anaKategori !== category) return false;
      const productRegion = product.rafKonum.trim().split(/\s*[-/]\s*/, 1)[0]?.trim() ?? "";
      if (region && productRegion !== region) return false;
      if (incomplete && [product.urunAdi, product.anaKategori, product.marka, product.malzeme, product.olcu, product.renk].every((value) => value.trim())) return false;
      if (!normalizedSearch) return true;
      return [product.urunAdi, product.barkodNo, product.koliDisBarkodNo]
        .some((value) => value.toLocaleLowerCase("tr-TR").includes(normalizedSearch));
    });
  }, [items, debounced, category, region, incomplete]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-navy-dark sm:text-2xl">Ürün Listesi</h1>
        <Link to="/products/new" className="flex min-h-11 shrink-0 items-center rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white">
          Yeni
        </Link>
      </div>
      {error && <Alert type="error">{error}</Alert>}
      <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Ürün adı veya barkod"
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3"
        >
          <option value="">Tüm kategoriler</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3"
          aria-label="Bölgeye göre filtrele"
        >
          <option value="">Tüm bölgeler</option>
          {regions.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <label className="flex items-center gap-2 bg-white rounded-xl border border-slate-300 px-3 py-3">
          <input type="checkbox" checked={incomplete} onChange={(e) => setIncomplete(e.target.checked)} />
          Eksik bilgili ürünler
        </label>
      </div>
      <p className="text-sm text-slate-500">{loading ? "Yükleniyor..." : `${filteredItems.length} / ${items.length} ürün`}</p>

      {!loading && filteredItems.length === 0 && !error && (
        <p className="text-sm text-slate-500 bg-white rounded-2xl p-4">Kayıt bulunamadı.</p>
      )}

      {isMobile ? <div className="space-y-3">
        {filteredItems.map((p) => (
          <button
            key={p.barkodNo}
            onClick={() => navigate(`/products/${encodeURIComponent(p.barkodNo)}`)}
            className="w-full text-left bg-white rounded-2xl p-4 shadow-sm"
          >
            <div className="font-semibold">{p.urunAdi || "İsimsiz ürün"}</div>
            <div className="mt-2 space-y-1 text-sm">
              <div className="break-all font-mono text-slate-600"><span className="font-sans text-xs text-slate-500">İç barkod: </span>{p.barkodNo || "-"}</div>
              <div className="break-all font-mono text-slate-600"><span className="font-sans text-xs text-slate-500">Dış barkod: </span>{p.koliDisBarkodNo || "-"}</div>
            </div>
            <div className="text-sm mt-2 text-slate-700">{p.anaKategori || "-"} · {p.marka || "-"}</div>
            <div className="text-xs text-slate-500 mt-1">{p.malzeme || "-"} · {p.rafKonum || "Raf yok"}</div>
          </button>
        ))}
      </div> : (

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="px-4 py-3">İç Barkod No</th>
              <th className="px-4 py-3">Dış Barkod No</th>
              <th className="px-4 py-3">Ürün Adı</th>
              <th className="px-4 py-3">Ana Kategori</th>
              <th className="px-4 py-3">Marka</th>
              <th className="px-4 py-3">Malzeme</th>
              <th className="px-4 py-3">Raf / Konum</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((p) => (
              <tr
                key={p.barkodNo}
                className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer"
                onClick={() => navigate(`/products/${encodeURIComponent(p.barkodNo)}`)}
              >
                <td className="px-4 py-3 font-mono">{p.barkodNo}</td>
                <td className="px-4 py-3 font-mono">{p.koliDisBarkodNo || "-"}</td>
                <td className="px-4 py-3">{p.urunAdi}</td>
                <td className="px-4 py-3">{p.anaKategori}</td>
                <td className="px-4 py-3">{p.marka}</td>
                <td className="px-4 py-3">{p.malzeme}</td>
                <td className="px-4 py-3">{p.rafKonum}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
