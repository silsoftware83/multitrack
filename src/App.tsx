import { useState, useEffect, useCallback, useRef } from 'react'
import { 
  Play, 
  Square, 
  Plus, 
  Trash2, 
  Volume2, 
  VolumeX,
  ListMusic,
  ChevronRight,
  Activity,
  AudioWaveform,
  Disc3,
  SlidersHorizontal,
  Timer,
  Sparkles,
  FlaskConical,
  Music2,
  Mic2,
  Settings2
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAudioEngine } from './hooks/useAudioEngine'
import type { Song, Track } from './types'

// ── Demo Config with Multi-Track ──────────────────────────
const COLORS = ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

const createDemoTracks = (): Track[] => [
  { id: 't1', name: 'Drums', volume: 0.8, isMuted: false, path: '', color: COLORS[0] },
  { id: 't2', name: 'Bass',  volume: 0.7, isMuted: false, path: '', color: COLORS[1] },
  { id: 't3', name: 'Keys',  volume: 0.6, isMuted: false, path: '', color: COLORS[2] },
  { id: 't4', name: 'Guitars', volume: 0.5, isMuted: false, path: '', color: COLORS[3] },
  { id: 't5', name: 'Synths', volume: 0.4, isMuted: false, path: '', color: COLORS[4] },
];

const DEMO_SONGS: Song[] = [
  { id: 'd1', name: 'Noche de Gloria', tracks: createDemoTracks(), clickPath: '', volumeClick: 1.0, isClickMuted: false },
  { id: 'd2', name: 'Fuego Santo',    tracks: createDemoTracks(), clickPath: '', volumeClick: 1.0, isClickMuted: false },
];

function App() {
  const [songs, setSongs] = useState<Song[]>([])
  const [currentSongIndex, setCurrentSongIndex] = useState<number>(-1)
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString())
  const [isDemoMode, setIsDemoMode] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  
  // Audio Engine
  const { 
    isPlaying, progress, duration, loading, 
    devices, selectedDeviceId, setOutputDevice,
    play, stop, setTrackVolume, setClickVolume 
  } = useAudioEngine()

  // Fake Progress for Demo
  const [demoProgress, setDemoProgress] = useState(0)
  const demoTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const tick = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    }, 1000)
    return () => clearInterval(tick)
  }, [])

  // Persistence
  useEffect(() => {
    if (isDemoMode) return
    const load = async () => {
      const saved = await (window as any).ipcRenderer?.loadSetlist()
      if (saved) try { setSongs(JSON.parse(saved)) } catch (e) {}
    }
    load()
  }, [isDemoMode])

  useEffect(() => {
    if (!isDemoMode && songs.length > 0) {
      (window as any).ipcRenderer?.saveSetlist(JSON.stringify(songs))
    }
  }, [songs, isDemoMode])

  // --- Handlers ---
  const handleAddSong = async () => {
    if (isDemoMode) return
    
    // 1. Pick multiple instrument tracks
    const paths = await (window as any).ipcRenderer.selectAudioFile(true) // multiSelect
    if (!paths || paths.length === 0) return

    // 2. Pick click track
    const clickPath = await (window as any).ipcRenderer.selectAudioFile()
    if (!clickPath) return

    const tracks: Track[] = paths.map((path: string, i: number) => ({
      id: Math.random().toString(36).substr(2, 9),
      name: path.split(/[\\/]/).pop()?.replace(/\.[^/.]+$/, "") || `Track ${i+1}`,
      path,
      volume: 0.8,
      isMuted: false,
      color: COLORS[i % COLORS.length]
    }))

    const newSong: Song = {
      id: Date.now().toString(),
      name: tracks[0]?.name || 'Nueva Canción',
      tracks,
      clickPath,
      volumeClick: 1.0,
      isClickMuted: false
    }

    setSongs(prev => [...prev, newSong])
    setCurrentSongIndex(songs.length)
  }

  const handlePlay = useCallback(() => {
    if (currentSongIndex < 0) return
    const song = songs[currentSongIndex]

    if (isDemoMode) {
      if (demoTimerRef.current) clearInterval(demoTimerRef.current)
      setDemoProgress(0)
      demoTimerRef.current = window.setInterval(() => {
        setDemoProgress(p => p >= 180 ? (clearInterval(demoTimerRef.current!), 0) : p + 0.1)
      }, 100)
    } else {
      play(song)
    }
  }, [currentSongIndex, songs, isDemoMode, play])

  const handleStop = useCallback(() => {
    if (isDemoMode) {
      if (demoTimerRef.current) clearInterval(demoTimerRef.current)
      setDemoProgress(0)
    } else {
      stop()
    }
  }, [isDemoMode, stop])

  const updateTrackVolume = (trackId: string, vol: number) => {
    const newSongs = [...songs]
    const track = newSongs[currentSongIndex].tracks.find(t => t.id === trackId)
    if (track) {
      track.volume = vol
      setSongs(newSongs)
      if (!isDemoMode) setTrackVolume(trackId, vol, track.isMuted)
    }
  }

  const toggleMute = (trackId: string) => {
    const newSongs = [...songs]
    const track = newSongs[currentSongIndex].tracks.find(t => t.id === trackId)
    if (track) {
      track.isMuted = !track.isMuted
      setSongs(newSongs)
      if (!isDemoMode) setTrackVolume(trackId, track.volume, track.isMuted)
    }
  }

  const toggleClickMute = () => {
    const newSongs = [...songs]
    const song = newSongs[currentSongIndex]
    song.isClickMuted = !song.isClickMuted
    setSongs(newSongs)
    if (!isDemoMode) setClickVolume(song.volumeClick, song.isClickMuted)
  }

  const currentSong = currentSongIndex >= 0 ? songs[currentSongIndex] : null
  const dispProgress = isDemoMode ? demoProgress : progress
  const dispDuration = isDemoMode ? 180 : duration
  const isCurrentlyPlaying = isDemoMode ? !!demoTimerRef.current : isPlaying

  return (
    <div className="flex h-screen w-screen bg-[#050507] text-[#f8fafc] overflow-hidden relative">
      <div className="mesh-bg" />

      {/* Sidebar */}
      <aside className="w-64 glass-panel z-10 flex flex-col m-3 mr-0 rounded-2xl shrink-0">
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-violet-400" />
              <span className="font-bold text-xs uppercase tracking-widest">Setlist</span>
            </div>
            <button onClick={handleAddSong} className="p-1.5 hover:bg-white/5 rounded-lg text-slate-500">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button 
            onClick={() => { setIsDemoMode(!isDemoMode); setSongs(isDemoMode ? [] : DEMO_SONGS); setCurrentSongIndex(0); }}
            className={`w-full py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition-all ${isDemoMode ? 'bg-amber-500/10 border-amber-500/20 text-amber-500' : 'bg-white/5 border-white/10 text-slate-500'}`}
          >
            {isDemoMode ? 'Salir de Demo' : 'Modo Demo'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {songs.map((song, i) => (
            <div 
              key={song.id}
              onClick={() => setCurrentSongIndex(i)}
              className={`p-3 rounded-xl cursor-pointer transition-all ${currentSongIndex === i ? 'bg-violet-600/20 ring-1 ring-violet-500/40' : 'hover:bg-white/5'}`}
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-slate-600">{(i+1).toString().padStart(2, '0')}</span>
                <span className={`text-sm font-medium truncate ${currentSongIndex === i ? 'text-white' : 'text-slate-400'}`}>{song.name}</span>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Mixer Area */}
      <main className="flex-1 flex flex-col p-3 gap-3 z-10 overflow-hidden">
        <header className="glass-panel rounded-2xl px-5 py-3 flex justify-between items-center">
          <div className="flex items-center gap-4">
            {isCurrentlyPlaying && (
              <div className="flex items-center gap-2 px-2.5 py-1 bg-red-500/10 text-red-500 border border-red-500/20 rounded-full text-[9px] font-bold tracking-widest uppercase">
                <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                Live
              </div>
            )}
            <span className="text-xs font-semibold text-slate-400">{currentSong?.name || 'No song selected'}</span>
          </div>
          <div className="flex items-center gap-3 text-slate-500">
            <button 
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-white/5 rounded-xl transition-colors group"
            >
              <Settings2 className="w-4 h-4 group-hover:text-violet-400" />
            </button>
            <div className="w-px h-4 bg-white/10" />
            <Timer className="w-3.5 h-3.5" />
            <span className="text-xs font-mono">{currentTime}</span>
          </div>
        </header>

        {/* Settings Modal */}
        <AnimatePresence>
          {showSettings && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-6"
              onClick={() => setShowSettings(false)}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                className="bg-[#0c0c0e] border border-white/10 rounded-3xl p-6 w-full max-w-md shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    <SlidersHorizontal className="w-5 h-5 text-violet-400" />
                    Audio Output Settings
                  </h2>
                  <button onClick={() => setShowSettings(false)} className="text-slate-500 hover:text-white">
                    <Square className="w-4 h-4 rotate-45" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase tracking-widest text-slate-500 font-bold block mb-2">Output Device (Interface)</label>
                    <select 
                      value={selectedDeviceId}
                      onChange={(e) => setOutputDevice(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-slate-300 outline-none focus:border-violet-500/50 transition-colors"
                    >
                      <option value="default">Default System Output</option>
                      {devices.map(device => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Device ${device.deviceId.slice(0,5)}...`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl">
                    <p className="text-[10px] text-amber-500/80 leading-relaxed font-medium">
                      Tip: If you're using a professional interface, select it above. Ensure your interface's sample rate matches (usually 44.1kHz or 48kHz).
                    </p>
                  </div>
                </div>

                <button 
                  onClick={() => setShowSettings(false)}
                  className="w-full mt-6 bg-violet-600 hover:bg-violet-500 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-violet-600/20"
                >
                  Apply & Close
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mixer Tracks */}
        <div className="flex-1 glass-panel rounded-2xl p-4 overflow-x-auto flex gap-4 items-end justify-start min-w-0">
          <AnimatePresence>
            {currentSong ? (
              <>
                {/* Instrument Channels */}
                {currentSong.tracks.map((track) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={track.id} 
                    className="flex flex-col items-center gap-3 w-20 shrink-0 h-full group"
                  >
                    <div className="flex-1 w-full bg-white/[0.02] border border-white/[0.05] rounded-2xl p-3 flex flex-col items-center gap-4 relative">
                      <div className="absolute top-0 left-0 w-full h-1 rounded-t-2xl" style={{ backgroundColor: track.color }} />
                      
                      <button 
                        onClick={() => toggleMute(track.id)}
                        className={`p-2 rounded-xl transition-all ${track.isMuted ? 'bg-red-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white'}`}
                      >
                        {track.isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>

                      <div className="flex-1 w-full flex flex-col items-center justify-end py-2">
                        <div className="relative h-full w-1.5 bg-white/5 rounded-full overflow-hidden flex flex-col justify-end">
                           <motion.div 
                             className="w-full rounded-full"
                             style={{ backgroundColor: track.color, height: `${track.volume * 100}%`, opacity: track.isMuted ? 0.2 : 1 }}
                           />
                        </div>
                        <input 
                          type="range" min="0" max="1" step="0.01"
                          value={track.volume}
                          onChange={(e) => updateTrackVolume(track.id, parseFloat(e.target.value))}
                          className="absolute inset-0 opacity-0 cursor-ns-resize"
                        />
                      </div>

                      <span className="text-[10px] font-mono text-slate-500 font-bold">{Math.round(track.volume * 100)}</span>
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-tighter text-slate-400 truncate w-full text-center">
                      {track.name}
                    </span>
                  </motion.div>
                ))}

                {/* Vertical Divider */}
                <div className="w-px h-2/3 bg-white/5 mx-2" />

                {/* Click Channel */}
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 w-20 shrink-0 h-full"
                >
                  <div className="flex-1 w-full bg-violet-600/5 border border-violet-500/10 rounded-2xl p-3 flex flex-col items-center gap-4">
                    <button 
                      onClick={toggleClickMute}
                      className={`p-2 rounded-xl transition-all ${currentSong.isClickMuted ? 'bg-red-500 text-white' : 'bg-violet-600/20 text-violet-400'}`}
                    >
                      <Mic2 className="w-4 h-4" />
                    </button>
                    <div className="flex-1 w-full flex flex-col items-center justify-end py-2 relative">
                      <div className="h-full w-1.5 bg-white/5 rounded-full overflow-hidden flex flex-col justify-end">
                        <div className="w-full bg-violet-500 rounded-full" style={{ height: `${currentSong.volumeClick * 100}%`, opacity: currentSong.isClickMuted ? 0.2 : 1 }} />
                      </div>
                      <input 
                        type="range" min="0" max="1" step="0.01"
                        value={currentSong.volumeClick}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value)
                          const newSongs = [...songs]
                          newSongs[currentSongIndex].volumeClick = val
                          setSongs(newSongs)
                          if (!isDemoMode) setClickVolume(val, currentSong.isClickMuted)
                        }}
                        className="absolute inset-0 opacity-0 cursor-ns-resize"
                      />
                    </div>
                    <span className="text-[10px] font-mono text-violet-400 font-bold">{Math.round(currentSong.volumeClick * 100)}</span>
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-tighter text-violet-400">Click</span>
                </motion.div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center opacity-10">
                <SlidersHorizontal className="w-20 h-20 mb-4" />
                <p className="text-2xl font-black uppercase tracking-[0.5em]">Console Off</p>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Transport Footer */}
        <footer className="glass-panel rounded-3xl p-5 flex flex-col gap-4">
          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-500"
              style={{ width: `${(dispProgress / dispDuration) * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => { setCurrentSongIndex(prev => Math.max(0, prev - 1)); handleStop(); }}
                className="p-3 hover:bg-white/5 rounded-2xl text-slate-500"
              >
                <ChevronRight className="w-6 h-6 rotate-180" />
              </button>
              <button 
                onClick={isCurrentlyPlaying ? handleStop : handlePlay}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all ${isCurrentlyPlaying ? 'bg-red-500 shadow-lg shadow-red-500/20' : 'bg-violet-600 shadow-lg shadow-violet-500/20'}`}
              >
                {isCurrentlyPlaying ? <Square className="w-6 h-6 fill-white" /> : <Play className="w-6 h-6 fill-white ml-1" />}
              </button>
              <button 
                onClick={() => { setCurrentSongIndex(prev => Math.min(songs.length - 1, prev + 1)); handleStop(); }}
                className="p-3 hover:bg-white/5 rounded-2xl text-slate-500"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
            <div className="text-right">
              <span className="text-4xl font-mono font-black tabular-nums">
                {Math.floor(dispProgress/60)}:{(Math.floor(dispProgress%60)).toString().padStart(2, '0')}
              </span>
              <span className="text-xl text-slate-700 font-mono ml-2">
                / {Math.floor(dispDuration/60)}:{(Math.floor(dispDuration%60)).toString().padStart(2, '0')}
              </span>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}

export default App