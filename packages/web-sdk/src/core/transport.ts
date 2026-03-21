import type { Envelope, ReplaySegment } from '@monitor/shared';

type TransportOptions = {
  dsn: string;
};

export class Transport {
  constructor(private readonly options: TransportOptions) {}

  async sendEnvelope(envelope: Envelope) {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
      const ok = navigator.sendBeacon(`${this.options.dsn}/api/ingest/envelope`, blob);
      if (ok) {
        return;
      }
    }

    await fetch(`${this.options.dsn}/api/ingest/envelope`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(envelope),
    });
  }

  async sendReplay(segment: ReplaySegment) {
    await fetch(`${this.options.dsn}/api/ingest/replay`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(segment),
    });
  }
}
