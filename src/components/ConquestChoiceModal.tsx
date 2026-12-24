import { artUrl } from '../data/art';
import { REGION_MAP } from '../data/regions';
import type { ConquestDoctrine, PendingConquest } from '../types/game';

interface ConquestChoiceModalProps {
  conquest: PendingConquest;
  onChoose: (doctrine: ConquestDoctrine) => void;
}

export function ConquestChoiceModal({ conquest, onChoose }: ConquestChoiceModalProps) {
  const region = REGION_MAP[conquest.regionId];
  if (!region) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Doctrina de las Tres Tiendas">
      <div className="modal-frame">
        <div className="modal-hero-banner">
          <img src={artUrl('siege_zhongdu_samarkand.jpg')} alt={`Caída de ${region.name}`} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="modal-hero-scrim" />
          <div className="modal-hero-caption">
            <div>
              <div className="chronicle-source">Doctrina de las Tres Tiendas · Conquista</div>
              <h2>{region.name} ha caído</h2>
            </div>
          </div>
        </div>
        <div className="modal-body">
          <p className="chronicle-text">
            Las puertas de <strong>{region.name}</strong> están abiertas. El color de tu tienda determinará el destino de sus habitantes y el eco psicológico sobre Eurasia entera.
          </p>
          <div className="tents-grid">
            <div className="tent-card tent-white">
              <div>
                <h3 style={{ color: '#f3ede0', fontSize: 15 }}>Tienda Blanca</h3>
                <div style={{ fontSize: 11, color: '#9bc97b', marginTop: 2 }}>Clemencia e Integración</div>
                <p style={{ fontSize: 12, color: 'var(--ink-bone)', marginTop: 8 }}>
                  Proteges vidas, bazares y cosechas. Ideal para mantener estabilidad, comercio y bajo descontento.
                </p>
                <div style={{ fontSize: 11, color: 'var(--gold-pale)', marginTop: 8 }}>
                  -10 Terror · Baja agitación · +{Math.round(region.baseSilver * 0.9)} plata
                </div>
              </div>
              <button id="btn-tent-white" className="btn btn-sm" onClick={() => onChoose('white_tent')}>
                Alzar Tienda Blanca
              </button>
            </div>

            <div className="tent-card tent-red">
              <div>
                <h3 style={{ color: '#f0c96e', fontSize: 15 }}>Tienda Roja</h3>
                <div style={{ fontSize: 11, color: '#e29659', marginTop: 2 }}>Saqueo y Artesanos</div>
                <p style={{ fontSize: 12, color: 'var(--ink-bone)', marginTop: 8 }}>
                  Saqueo controlado del tesoro y deportación selectiva de ingenieros, herreros y escribas para tu maquinaria de asedio.
                </p>
                <div style={{ fontSize: 11, color: 'var(--gold-pale)', marginTop: 8 }}>
                  +8 Terror · +{Math.round(region.baseSilver * 2.1)} plata · +{region.biome === 'walled_metropolis' ? 24 : 10} ing.
                </div>
              </div>
              <button id="btn-tent-red" className="btn btn-sm btn-primary" onClick={() => onChoose('red_tent')}>
                Alzar Tienda Roja
              </button>
            </div>

            <div className="tent-card tent-black">
              <div>
                <h3 style={{ color: '#ff9b96', fontSize: 15 }}>Tienda Negra</h3>
                <div style={{ fontSize: 11, color: '#e06d66', marginTop: 2 }}>Terror Ejemplar</div>
                <p style={{ fontSize: 12, color: 'var(--ink-bone)', marginTop: 8 }}>
                  Castigo implacable para aterrorizar a las fortalezas vecinas y forzar futuras rendiciones sin derramar sangre mongola.
                </p>
                <div style={{ fontSize: 11, color: 'var(--gold-pale)', marginTop: 8 }}>
                  +20 Terror · +{Math.round(region.baseSilver * 3.0)} plata · Alta devastación
                </div>
              </div>
              <button id="btn-tent-black" className="btn btn-sm btn-crimson" onClick={() => onChoose('black_tent')}>
                Alzar Tienda Negra
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
