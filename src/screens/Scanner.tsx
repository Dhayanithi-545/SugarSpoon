import { useEffect, useRef, useState } from 'react';
import { buzz, getDetector, pickCode } from '../scan';
import { go, productLink } from '../hooks';

type Status = 'starting' | 'loading' | 'running' | 'denied' | 'nocamera' | 'error';

const MESSAGES: Record<Exclude<Status, 'running' | 'starting' | 'loading'>, string> = {
  denied: 'Camera access was blocked. Allow the camera in your browser settings, or type the number instead.',
  nocamera: "We couldn't find a camera. You can scan from a photo or type the number instead.",
  error: "The scanner couldn't start. Please type the number instead.",
};

/** Full-screen live scanner. `then` decides where a found barcode goes. */
export function Scanner({ params }: { params: URLSearchParams }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>('starting');
  const [torchable, setTorchable] = useState(false);
  const [torch, setTorch] = useState(false);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const backTo = params.get('then') === 'compare' ? compareBack(params) : '/';

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer = 0;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('nocamera');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        const name = (e as Error).name;
        setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nocamera' : 'error');
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const track = stream.getVideoTracks()[0];
      trackRef.current = track;
      try {
        const caps = track.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
        setTorchable(!!caps?.torch);
      } catch {
        setTorchable(false);
      }
      const video = videoRef.current!;
      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // autoplay may need a tap on some phones; muted + playsInline normally avoids this
      }
      setStatus('loading');
      let detector;
      try {
        detector = await getDetector();
      } catch {
        setStatus('error');
        return;
      }
      if (stopped) return;
      setStatus('running');

      const tick = async () => {
        if (stopped) return;
        if (video.readyState >= 2) {
          try {
            const code = pickCode(await detector.detect(video));
            if (code && !stopped) {
              stopped = true;
              buzz(60);
              stream?.getTracks().forEach((t) => t.stop());
              found(code);
              return;
            }
          } catch {
            // a frame failed to read; keep trying
          }
        }
        timer = window.setTimeout(tick, 140);
      };
      tick();
    }

    function found(code: string) {
      if (params.get('then') === 'compare') {
        const q = new URLSearchParams(params);
        q.delete('then');
        const slot = q.get('slot') === 'b' ? 'b' : 'a';
        q.delete('slot');
        q.set(slot, code);
        go(`/compare?${q}`, true);
      } else {
        go(productLink(code), true);
      }
    }

    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      trackRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleTorch() {
    const t = trackRef.current;
    if (!t) return;
    try {
      await t.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorchable(false);
    }
  }

  const problem = status === 'denied' || status === 'nocamera' || status === 'error';
  return (
    <div className="scanner" role="dialog" aria-modal="true" aria-label="Barcode scanner">
      <video ref={videoRef} className="scanner-video" muted playsInline autoPlay aria-hidden="true" />
      <div className="scanner-shade" aria-hidden="true">
        <div className={`viewfinder${status === 'running' ? ' live' : ''}`}>
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
          <span className="laser" />
        </div>
      </div>
      <div className="scanner-top">
        <button type="button" className="round-btn" onClick={() => history.length > 1 ? history.back() : go(backTo, true)} aria-label="Close scanner">
          <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        {torchable && (
          <button type="button" className={`round-btn${torch ? ' on' : ''}`} onClick={toggleTorch} aria-pressed={torch} aria-label="Torch">
            <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M8 3h8l-1 6H9zM9 9h6l-1 12h-4z" /></svg>
          </button>
        )}
      </div>
      <div className="scanner-bottom">
        <p className="scanner-hint" role="status">
          {problem ? MESSAGES[status] : status === 'running' ? 'Point at the barcode on the pack' : 'Starting the camera…'}
        </p>
        <a className="btn btn-light" href={params.get('then') === 'compare' ? `#${backTo}` : '#/'} onClick={(e) => {
          if (params.get('then') !== 'compare') {
            e.preventDefault();
            go('/', true);
            setTimeout(() => document.querySelector<HTMLInputElement>('.search input')?.focus(), 50);
          }
        }}>
          Type it instead
        </a>
      </div>
    </div>
  );
}

function compareBack(params: URLSearchParams) {
  const q = new URLSearchParams(params);
  q.delete('then');
  q.delete('slot');
  return `/compare?${q}`;
}
