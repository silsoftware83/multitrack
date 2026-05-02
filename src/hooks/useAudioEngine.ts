import { useState, useCallback, useRef, useEffect } from 'react';
import type { Song, Track } from '../types';

export type { Song, Track };

interface TrackNodes {
  source: AudioBufferSourceNode;
  gain: GainNode;
  panner: StereoPannerNode;
}

export const useAudioEngine = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress]   = useState(0);
  const [duration, setDuration]   = useState(0);
  const [loading, setLoading]     = useState(false);
  const [devices, setDevices]     = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');

  const audioCtx     = useRef<AudioContext | null>(null);
  const clickNodes   = useRef<TrackNodes | null>(null);
  const trackNodes   = useRef<Map<string, TrackNodes>>(new Map());
  const timerRef     = useRef<number | null>(null);
  const startTime    = useRef(0);
  const maxDuration  = useRef(0);

  // --- Device Management ---
  const updateDevices = async () => {
    const allDevices = await navigator.mediaDevices.enumerateDevices();
    const outputs = allDevices.filter(d => d.kind === 'audiooutput');
    setDevices(outputs);
  };

  useEffect(() => {
    updateDevices();
    navigator.mediaDevices.ondevicechange = updateDevices;
  }, []);

  const getCtx = () => {
    if (!audioCtx.current) {
      audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtx.current;
  };

  // Route output to a specific device (Requires Chrome/Electron support for setSinkId)
  const setOutputDevice = async (deviceId: string) => {
    const ctx = getCtx();
    if ((ctx as any).setSinkId) {
      try {
        await (ctx as any).setSinkId(deviceId);
        setSelectedDeviceId(deviceId);
      } catch (err) {
        console.error('Error setting output device:', err);
      }
    }
  };

  const fetchBuffer = async (path: string): Promise<AudioBuffer> => {
    const ctx = getCtx();
    const res = await fetch(`audio://${path}`);
    const ab  = await res.arrayBuffer();
    return ctx.decodeAudioData(ab);
  };

  const makeNodes = (buffer: AudioBuffer, volume: number, muted: boolean, pan: number = 0): TrackNodes => {
    const ctx    = getCtx();
    const source = ctx.createBufferSource();
    const gain   = ctx.createGain();
    const panner = ctx.createStereoPanner();
    
    source.buffer        = buffer;
    gain.gain.value      = muted ? 0 : volume;
    panner.pan.value     = pan;

    source.connect(panner);
    panner.connect(gain);
    gain.connect(ctx.destination);
    
    return { source, gain, panner };
  };

  const stop = useCallback(() => {
    trackNodes.current.forEach(({ source }) => { try { source.stop(); } catch {} });
    trackNodes.current.clear();
    if (clickNodes.current) {
      try { clickNodes.current.source.stop(); } catch {}
      clickNodes.current = null;
    }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    setIsPlaying(false);
    setProgress(0);
  }, []);

  const play = useCallback(async (song: Song) => {
    const ctx = getCtx();
    if (ctx.state === 'suspended') await ctx.resume();
    stop();
    setLoading(true);

    try {
      const trackBufferPromises = song.tracks.map(t => t.path ? fetchBuffer(t.path) : null);
      const clickBufferPromise  = song.clickPath ? fetchBuffer(song.clickPath) : null;

      const [trackBuffers, clickBuffer] = await Promise.all([
        Promise.all(trackBufferPromises),
        clickBufferPromise,
      ]);

      const validBuffers = [...trackBuffers, clickBuffer].filter(b => b !== null) as AudioBuffer[];
      maxDuration.current = Math.max(...validBuffers.map(b => b.duration), 0);
      setDuration(maxDuration.current);

      song.tracks.forEach((track, i) => {
        if (trackBuffers[i]) {
          const nodes = makeNodes(trackBuffers[i]!, track.volume, track.isMuted, 0); // pan can be added to track type
          trackNodes.current.set(track.id, nodes);
        }
      });

      if (clickBuffer) {
        clickNodes.current = makeNodes(clickBuffer, song.volumeClick, song.isClickMuted, 0);
      }

      startTime.current = ctx.currentTime;
      trackNodes.current.forEach(({ source }) => source.start(0));
      if (clickNodes.current) clickNodes.current.source.start(0);

      setIsPlaying(true);
      setLoading(false);

      timerRef.current = window.setInterval(() => {
        const elapsed = ctx.currentTime - startTime.current;
        setProgress(elapsed);
        if (elapsed >= maxDuration.current) stop();
      }, 100);

    } catch (err) {
      console.error('Audio engine error:', err);
      setLoading(false);
    }
  }, [stop]);

  const setTrackVolume = useCallback((trackId: string, volume: number, muted: boolean) => {
    const nodes = trackNodes.current.get(trackId);
    if (nodes) nodes.gain.gain.value = muted ? 0 : volume;
  }, []);

  const setClickVolume = useCallback((volume: number, muted: boolean) => {
    if (clickNodes.current) clickNodes.current.gain.gain.value = muted ? 0 : volume;
  }, []);

  return {
    isPlaying, progress, duration, loading, devices, selectedDeviceId,
    play, stop, setTrackVolume, setClickVolume, setOutputDevice
  };
};
