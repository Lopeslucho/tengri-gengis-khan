import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { CODEX_CATEGORIES, CODEX_ENTRIES } from '../data/codex';

interface CodexModalProps {
  onClose: () => void;
}

export function CodexModal({ onClose }: CodexModalProps) {
  const [cat, setCat] = useState<string>('personajes');
  const [query, setQuery] = useState('');
  const filtered = CODEX_ENTRIES.filter((e) => {
    const matchCat = query.trim().length > 0 || e.category === cat;
    const q = query.toLowerCase().trim();
    const matchQ = !q || e.title.toLowerCase().includes(q) || e.body.toLowerCase().includes(q) || e.subtitle.toLowerCase().includes(q);
    return matchCat && matchQ;
  });
  const [selectedId, setSelectedId] = useState<string>(CODEX_ENTRIES[0].id);
  const [mobileReading, setMobileReading] = useState(false);
  const current = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Códice Histórico Kökö Debter">
      <div className="modal-frame modal-wide">
        <div className="modal-header">
          <div>
            <h2><BookOpen size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />Códice Kökö Debter (Libro Azul)</h2>
            <div className="drawer-subtitle">Enciclopedia histórica sobre Gengis Khan, la estepa y la Ruta de la Seda</div>
          </div>
          <button id="btn-close-codex" className="btn btn-sm btn-ghost" onClick={onClose}>
            <X size={16} /> Cerrar
          </button>
        </div>

        <div className="modal-tabs">
          {CODEX_CATEGORIES.map((c) => (
            <button
              key={c.id}
              id={`tab-codex-${c.id}`}
              className={`tab-btn ${cat === c.id && !query ? 'active' : ''}`}
              onClick={() => {
                setCat(c.id);
                setQuery('');
                setMobileReading(false);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="modal-body">
          <input
            id="input-codex-search"
            className="search-input"
            type="search"
            placeholder="Buscar personajes, tácticas, leyes, ciudades…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setMobileReading(false);
            }}
          />
          <div className={`codex-layout ${mobileReading ? 'reading-mode' : ''}`}>
            <div className="codex-list">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  id={`btn-codex-${item.id}`}
                  className={`codex-entry-btn ${current?.id === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedId(item.id);
                    setMobileReading(true);
                  }}
                >
                  <strong>{item.title}</strong>
                  <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>{item.subtitle}</div>
                </button>
              ))}
              {filtered.length === 0 && <div className="drawer-subtitle">Sin entradas para esa búsqueda.</div>}
            </div>

            {current && (
              <article className="codex-article">
                <button
                  id="btn-codex-back-list"
                  className="btn btn-sm btn-ghost codex-back-btn"
                  onClick={() => setMobileReading(false)}
                >
                  ← Volver al índice ({filtered.length})
                </button>
                {current.period && <span className="tag tag-gold" style={{ alignSelf: 'flex-start' }}>{current.period}</span>}
                <h3>{current.title}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--gold-bright)' }}>{current.subtitle}</div>
                <div className="codex-article-body">{current.body}</div>
                {current.source && (
                  <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 8 }}>
                    Fuente histórica: {current.source}
                  </div>
                )}
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
