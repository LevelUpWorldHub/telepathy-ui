import { useEffect, useRef } from 'react'
import type { TelepathyController } from '../hooks/useTelepathy'

export function CameraStage({ app }: { app: TelepathyController }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const appRef = useRef(app)
  appRef.current = app
  const simulated =
    app.modes.hands === 'simulated' || app.modes.gaze === 'simulated' || app.modes.face === 'simulated'

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let frame = 0
    const draw = () => {
      const current = appRef.current
      const { width, height } = canvas
      ctx.fillStyle = '#070b10'
      ctx.fillRect(0, 0, width, height)
      if (current.cameraLive && current.videoRef.current && current.videoRef.current.readyState >= 2) {
        ctx.save()
        if (current.cameraMirror) {
          ctx.translate(width, 0)
          ctx.scale(-1, 1)
        }
        ctx.drawImage(current.videoRef.current, 0, 0, width, height)
        ctx.restore()
      } else {
        drawSimScene(
          ctx,
          width,
          height,
          current.vision.faceX,
          current.vision.faceY,
          current.vision.handX,
          current.vision.handY,
        )
      }
      drawHud(ctx, width, height, current)
      frame = window.requestAnimationFrame(draw)
    }
    frame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <section className="panel camera-panel">
      <div className="panel-head">
        <h2>Local Vision</h2>
        <p>Webcam head, gaze, face, and hand tracking stays on-device.</p>
      </div>
      <div className="camera-toolbar">
        <button type="button" className={app.cameraLive ? 'btn on' : 'btn'} onClick={app.toggleCamera}>
          Camera {app.cameraLive ? 'ON' : 'OFF'}
        </button>
        <span className="privacy">LOCAL ONLY · ZERO CLOUD UPLOAD</span>
        <span className={`tag ${app.cameraLive ? 'live' : 'sim'}`}>{app.cameraLive ? 'Live Hardware' : 'Simulated'}</span>
        {simulated && !app.cameraLive ? <span className="muted">Simulated Camera Mode</span> : null}
      </div>
      {app.cameraError ? <p className="error">{app.cameraError}. Vision channels fell back to Simulated.</p> : null}
      <div className="camera-frame">
        <video ref={app.videoRef} className="hidden-video" playsInline muted />
        <canvas ref={canvasRef} width={640} height={360} />
      </div>
      <dl className="zone-readout">
        <div>
          <dt>Zone</dt>
          <dd>{app.vision.zone}</dd>
        </div>
        <div>
          <dt>Gesture</dt>
          <dd>{app.vision.gesture}</dd>
        </div>
        <div>
          <dt>Gaze</dt>
          <dd>
            {app.vision.gazeX.toFixed(2)}, {app.vision.gazeY.toFixed(2)}
          </dd>
        </div>
        <div>
          <dt>Head</dt>
          <dd>
            yaw {app.vision.yaw.toFixed(2)} · pitch {app.vision.pitch.toFixed(2)}
          </dd>
        </div>
      </dl>
    </section>
  )
}

function drawSimScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  faceX: number,
  faceY: number,
  handX: number,
  handY: number,
) {
  ctx.fillStyle = '#101820'
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = '#1d3344'
  for (let x = 0; x < width; x += 32) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  ctx.fillStyle = '#c9a27a'
  ctx.beginPath()
  ctx.ellipse(faceX * width, faceY * height, 54, 70, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1b242c'
  ctx.beginPath()
  ctx.ellipse(faceX * width - 16, faceY * height - 10, 7, 5, 0, 0, Math.PI * 2)
  ctx.ellipse(faceX * width + 16, faceY * height - 10, 7, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d7b08a'
  ctx.beginPath()
  ctx.ellipse(handX * width, handY * height, 28, 18, 0.3, 0, Math.PI * 2)
  ctx.fill()
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  app: TelepathyController,
) {
  ctx.strokeStyle = 'rgba(126,224,214,0.7)'
  ctx.strokeRect(app.vision.faceX * width - 60, app.vision.faceY * height - 78, 120, 150)
  ctx.fillStyle = '#e8b15a'
  ctx.beginPath()
  ctx.arc(app.vision.gazeX * width, app.vision.gazeY * height, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#7ee0d6'
  ctx.strokeRect(app.vision.handX * width - 30, app.vision.handY * height - 20, 60, 40)
  ctx.fillStyle = 'rgba(7,9,12,0.72)'
  ctx.fillRect(12, 12, 210, 54)
  ctx.fillStyle = '#d7efe9'
  ctx.font = '12px IBM Plex Mono, monospace'
  ctx.fillText(`ZONE ${app.vision.zone.toUpperCase()}`, 22, 32)
  ctx.fillText(`DWELL ${Math.round(app.vision.dwellMs)}ms`, 22, 50)
}
