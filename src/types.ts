// ── Individual instrument track ─────────────────────────────
export interface Track {
  id: string;
  name: string;       // e.g. "Piano", "Strings", "Bass"
  path: string;       // absolute file path
  volume: number;     // 0 – 1
  isMuted: boolean;
  color: string;      // hex color for the mixer channel strip
}

// ── Song (one entry in the setlist) ──────────────────────────
export interface Song {
  id: string;
  name: string;
  tracks: Track[];        // N independent instrument tracks
  clickPath: string;      // dedicated click / metronome file
  volumeClick: number;
  isClickMuted: boolean;
}

// ── Setlist ───────────────────────────────────────────────────
export interface Setlist {
  id: string;
  name: string;
  songs: Song[];
}
