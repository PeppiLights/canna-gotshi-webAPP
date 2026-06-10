import { useEffect, useRef } from "react";

export type AudioSfxType =
  | "water"
  | "click"
  | "feed"
  | "light"
  | "level"
  | "harvest"
  | "success"
  | "error"
  | "ambient_toggle";

export function useAmbientAudio(
  isAudioEnabled: boolean,
  isAmbientEnabled: boolean
) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  
  // Ambient Sound Nodes
  const windSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const windFilterRef = useRef<BiquadFilterNode | null>(null);
  const windGainRef = useRef<GainNode | null>(null);
  const windLFORef = useRef<OscillatorNode | null>(null);
  
  const humOsc1Ref = useRef<OscillatorNode | null>(null);
  const humOsc2Ref = useRef<OscillatorNode | null>(null);
  const humGainRef = useRef<GainNode | null>(null);
  
  const mainAmbientGainRef = useRef<GainNode | null>(null);
  const chirpIntervalRef = useRef<any | null>(null);

  // Lazy initialize AudioContext on demand
  const getAudioContext = (): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtxRef.current = new AudioCtxClass();
      }
    }
    // Resume context if suspended
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch((err) => {
        console.warn("Unable to resume AudioContext:", err);
      });
    }
    return audioCtxRef.current;
  };

  // Generate specialized white noise buffer for wind/rain simulation
  const createNoiseBuffer = (ctx: AudioContext): AudioBuffer => {
    const bufferSize = 3 * ctx.sampleRate; // 3 seconds loop
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    // Fill first channel with white noise
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  };

  // Synthesize a gentle bird chirp or forest cricket at random/scheduled intervals
  const playRandomNatureChirp = (ctx: AudioContext, destination: AudioNode) => {
    try {
      const now = ctx.currentTime;
      const isChirp = Math.random() > 0.45; // 55% chance chirp (cricket/leaf), 45% water drop

      if (isChirp) {
        // Synthesise highly realistic gentle cricket chirps
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(2800, now);
        
        // Fast flutter effect using gain node scheduled parameters
        gain.gain.setValueAtTime(0, now);
        // Series of 3 short chirps
        for (let j = 0; j < 3; j++) {
          const t = now + j * 0.12;
          gain.gain.linearRampToValueAtTime(0.015, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.00001, t + 0.1);
        }
        
        osc.connect(gain);
        gain.connect(destination);
        osc.start(now);
        osc.stop(now + 0.5);
      } else {
        // Synthesise organic water droplet "plop"
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        // Fast pitch slide upward generates a droplet plop sound
        osc.frequency.setValueAtTime(450, now);
        osc.frequency.exponentialRampToValueAtTime(1400, now + 0.12);
        
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.02, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.12);
        
        osc.connect(gain);
        gain.connect(destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch (e) {
      // safe bypass
    }
  };

  // Start background ambient soundscapes (Wind + Growbox Fan Hum)
  const startAmbient = () => {
    const ctx = getAudioContext();
    if (!ctx) return;

    try {
      // 1. Create main ambient slider / gain path
      if (!mainAmbientGainRef.current) {
        mainAmbientGainRef.current = ctx.createGain();
        mainAmbientGainRef.current.connect(ctx.destination);
      }
      
      const mainGain = mainAmbientGainRef.current;
      // Set to 0 and fade-in to prevent audio click
      mainGain.gain.setValueAtTime(0, ctx.currentTime);
      mainGain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 1.5); // 1.5s fade-in

      // 2. Build Organic wind / Rustling canopy leaves simulator
      if (!windSourceRef.current) {
        const noiseBuf = createNoiseBuffer(ctx);
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;

        const windFltr = ctx.createBiquadFilter();
        windFltr.type = "bandpass";
        windFltr.Q.value = 1.8;
        windFltr.frequency.value = 350; // Base centered frequency for a dark, airy wind

        const windG = ctx.createGain();
        windG.gain.value = 0.07; // Very gentle backing breeze

        // Create slow LFO (Low-Frequency Oscillator) to modulate the filter frequency
        const windLfo = ctx.createOscillator();
        const windLfoGain = ctx.createGain();
        windLfo.type = "sine";
        windLfo.frequency.value = 0.05; // 20-second cycles
        windLfoGain.gain.value = 120; // fluctuate bandpass between 230Hz and 470Hz

        // Connnections
        windSrc.connect(windFltr);
        windFltr.connect(windG);
        windG.connect(mainGain);

        windLfo.connect(windLfoGain);
        windLfoGain.connect(windFltr.frequency);

        // Start oscillator and buffer source
        windSrc.start(0);
        windLfo.start(0);

        // Store refs
        windSourceRef.current = windSrc;
        windFilterRef.current = windFltr;
        windGainRef.current = windG;
        windLFORef.current = windLfo;
      }

      // 3. Build Hydroponic Ventilation Fan / Root-Hum Drone
      if (!humOsc1Ref.current) {
        // Oscillator 1: ultra-low carrier (80Hz deep bass)
        const osc1 = ctx.createOscillator();
        osc1.type = "sine";
        osc1.frequency.value = 80;

        // Oscillator 2: mild resonant harmonic (140Hz warm drone)
        const osc2 = ctx.createOscillator();
        osc2.type = "triangle";
        osc2.frequency.value = 140;

        // Combined low hum gain
        const humG = ctx.createGain();
        humG.gain.value = 0.03; // Extremely subtle, non-intrusive backdrop

        osc1.connect(humG);
        osc2.connect(humG);
        humG.connect(mainGain);

        osc1.start(0);
        osc2.start(0);

        humOsc1Ref.current = osc1;
        humOsc2Ref.current = osc2;
        humGainRef.current = humG;
      }

      // 4. Start periodic nature sounds timer (crickets, water dripping)
      if (!chirpIntervalRef.current) {
        chirpIntervalRef.current = setInterval(() => {
          // 40% chance of playing an acoustic highlight every 6 seconds
          if (Math.random() < 0.45) {
            playRandomNatureChirp(ctx, mainGain);
          }
        }, 6000);
      }
    } catch (e) {
      console.warn("Could not start ambient synthesizer:", e);
    }
  };

  // Stop background ambient soundscapes with a smooth fade-out
  const stopAmbient = () => {
    const ctx = audioCtxRef.current;
    if (chirpIntervalRef.current) {
      clearInterval(chirpIntervalRef.current);
      chirpIntervalRef.current = null;
    }

    if (mainAmbientGainRef.current && ctx) {
      try {
        const mainGain = mainAmbientGainRef.current;
        const now = ctx.currentTime;
        mainGain.gain.setValueAtTime(mainGain.gain.value, now);
        mainGain.gain.exponentialRampToValueAtTime(0.00001, now + 0.8); // 800ms fade-out
        
        setTimeout(() => {
          // Cleanup node instances fully
          try {
            if (windSourceRef.current) {
              windSourceRef.current.stop();
              windSourceRef.current.disconnect();
              windSourceRef.current = null;
            }
            if (windLFORef.current) {
              windLFORef.current.stop();
              windLFORef.current.disconnect();
              windLFORef.current = null;
            }
            if (humOsc1Ref.current) {
              humOsc1Ref.current.stop();
              humOsc1Ref.current.disconnect();
              humOsc1Ref.current = null;
            }
            if (humOsc2Ref.current) {
              humOsc2Ref.current.stop();
              humOsc2Ref.current.disconnect();
              humOsc2Ref.current = null;
            }
            if (mainAmbientGainRef.current) {
              mainAmbientGainRef.current.disconnect();
              mainAmbientGainRef.current = null;
            }
            if (windFilterRef.current) windFilterRef.current = null;
            if (windGainRef.current) windGainRef.current = null;
            if (humGainRef.current) humGainRef.current = null;
          } catch (e) {
            // suppress silent cleanup errors
          }
        }, 900);
      } catch (err) {
        // safe bypass
      }
    }
  };

  // Play beautiful user feedback audio clips
  const playSfx = (type: AudioSfxType) => {
    if (!isAudioEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      switch (type) {
        case "click": {
          // Crisp, organic click/pop feedback
          osc.type = "sine";
          osc.frequency.setValueAtTime(650, now);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.04);
          osc.start(now);
          osc.stop(now + 0.05);
          break;
        }
        case "water": {
          // Fluid organic watering droplet bubble cluster
          osc.type = "sine";
          osc.frequency.setValueAtTime(450, now);
          osc.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
          gain.gain.setValueAtTime(0.25, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.start(now);
          osc.stop(now + 0.18);
          break;
        }
        case "feed": {
          // Rich, warm electronic feeding chord sound
          const subOsc = ctx.createOscillator();
          const subGain = ctx.createGain();
          subOsc.connect(subGain);
          subGain.connect(ctx.destination);

          osc.type = "triangle";
          osc.frequency.setValueAtTime(240, now);
          osc.frequency.exponentialRampToValueAtTime(780, now + 0.25);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

          subOsc.type = "sine";
          subOsc.frequency.setValueAtTime(120, now);
          subOsc.frequency.exponentialRampToValueAtTime(390, now + 0.25);
          subGain.gain.setValueAtTime(0.12, now);
          subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

          osc.start(now);
          subOsc.start(now);
          osc.stop(now + 0.3);
          subOsc.stop(now + 0.3);
          break;
        }
        case "light": {
          // Futuristic dimmer sweep
          osc.type = "sine";
          osc.frequency.setValueAtTime(950, now);
          osc.frequency.setValueAtTime(1350, now + 0.06);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.start(now);
          osc.stop(now + 0.15);
          break;
        }
        case "level": {
          // Magnificent upward retro arpeggio of level up!
          const notes = [329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // E4, G4, C5, E5, G5, C6
          osc.type = "sine";
          gain.gain.setValueAtTime(0, now);
          
          notes.forEach((freq, idx) => {
            const timeOffset = now + idx * 0.085;
            osc.frequency.setValueAtTime(freq, timeOffset);
            gain.gain.setValueAtTime(0.16, timeOffset);
            gain.gain.exponentialRampToValueAtTime(0.001, timeOffset + 0.3);
          });

          osc.start(now);
          osc.stop(now + 0.8);
          break;
        }
        case "harvest": {
          // Rich, multi-timbral major chord celebration sweep for successful harvesting
          const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
          const oscillators: OscillatorNode[] = [];
          
          notes.forEach((freq, idx) => {
            const extraOsc = ctx.createOscillator();
            const extraGain = ctx.createGain();
            
            extraOsc.type = "sine";
            extraOsc.frequency.setValueAtTime(freq, now);
            extraOsc.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.7); // ascending harmonics
            
            extraGain.gain.setValueAtTime(0.08, now);
            extraGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
            
            extraOsc.connect(extraGain);
            extraGain.connect(ctx.destination);
            extraOsc.start(now);
            extraOsc.stop(now + 0.9);
            oscillators.push(extraOsc);
          });
          break;
        }
        case "success": {
          // Short beautiful major chord feedback (D4 -> F#4 -> A4)
          osc.type = "sine";
          osc.frequency.setValueAtTime(293.66, now);
          osc.frequency.setValueAtTime(369.99, now + 0.08);
          osc.frequency.setValueAtTime(440.00, now + 0.16);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
          osc.start(now);
          osc.stop(now + 0.35);
          break;
        }
        case "error": {
          // Warning/Error low dull double buzz
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(140, now);
          // filter out harsh treble
          const lowpass = ctx.createBiquadFilter();
          lowpass.type = "lowpass";
          lowpass.frequency.setValueAtTime(400, now);
          
          osc.disconnect(gain);
          osc.connect(lowpass);
          lowpass.connect(gain);
          
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.setValueAtTime(0, now + 0.1);
          gain.gain.setValueAtTime(0.15, now + 0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          
          osc.start(now);
          osc.stop(now + 0.35);
          break;
        }
        case "ambient_toggle": {
          // Sound indicating ambient activation/deactivation
          osc.type = "sine";
          osc.frequency.setValueAtTime(isAmbientEnabled ? 520 : 660, now);
          osc.frequency.exponentialRampToValueAtTime(isAmbientEnabled ? 660 : 440, now + 0.12);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.start(now);
          osc.stop(now + 0.15);
          break;
        }
      }
    } catch (e) {
      console.warn("Sound effect execution error:", e);
    }
  };

  // Sync background ambient sound loop based on master audio power & ambient switches
  useEffect(() => {
    if (isAudioEnabled && isAmbientEnabled) {
      startAmbient();
    } else {
      stopAmbient();
    }

    return () => {
      // Direct fast cleanup on updates/unmounts
      if (chirpIntervalRef.current) {
        clearInterval(chirpIntervalRef.current);
      }
    };
  }, [isAudioEnabled, isAmbientEnabled]);

  // Handle ultimate unmount cleanup
  useEffect(() => {
    return () => {
      stopAmbient();
    };
  }, []);

  return { playSfx, getAudioContext };
}
