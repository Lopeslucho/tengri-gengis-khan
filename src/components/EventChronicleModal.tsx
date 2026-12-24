import type { HistoricalEvent } from '../types/game';

interface EventChronicleModalProps {
  event: HistoricalEvent;
  onChoose: (choiceId: string) => void;
}

export function EventChronicleModal({ event, onChoose }: EventChronicleModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={event.title}>
      <div className="modal-frame modal-narrow">
        {event.image && (
          <div className="modal-hero-banner">
            <img src={event.image} alt={event.title} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            <div className="modal-hero-scrim" />
            <div className="modal-hero-caption">
              <div>
                <div className="chronicle-source">{event.sourceRef} · Año {event.year}</div>
                <h2>{event.title}</h2>
              </div>
            </div>
          </div>
        )}
        <div className="modal-body">
          {!event.image && (
            <div>
              <div className="chronicle-source">{event.sourceRef} · Año {event.year}</div>
              <h2 style={{ marginTop: 4 }}>{event.title}</h2>
            </div>
          )}
          <p className="chronicle-text">{event.body}</p>
          <div className="choice-list">
            {event.choices.map((ch) => (
              <button
                key={ch.id}
                id={`btn-event-choice-${ch.id}`}
                className="choice-btn"
                onClick={() => onChoose(ch.id)}
              >
                <span className="choice-title">{ch.label}</span>
                <span className="choice-effects">{ch.summary}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
