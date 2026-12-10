import { useRef, useState, useEffect } from "react";
import PageHeader from "../components/PageHeader";

const PAPER = "#FAF8F2";

export default function Whiteboard() {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [color, setColor] = useState("#111111");
  const [brushSize, setBrushSize] = useState(2);

  function clearCanvas() {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PAPER;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.restore();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    // 2x backing store for high-DPI screens; CSS keeps the element size.
    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    canvas.getContext("2d")?.scale(2, 2);
    clearCanvas();
  }, []);

  function point(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    // Scale back if the window was resized after the canvas was sized.
    return [
      ((e.clientX - rect.left) / rect.width) * (canvasRef.current.width / 2),
      ((e.clientY - rect.top) / rect.height) * (canvasRef.current.height / 2)
    ];
  }

  function start(e) {
    const context = canvasRef.current.getContext("2d");
    e.currentTarget.setPointerCapture(e.pointerId);
    context.lineCap = "round";
    context.strokeStyle = color;
    context.lineWidth = brushSize;
    context.beginPath();
    context.moveTo(...point(e));
    drawing.current = true;
  }

  function draw(e) {
    if (!drawing.current) return;
    const context = canvasRef.current.getContext("2d");
    context.lineTo(...point(e));
    context.stroke();
  }

  function stop() {
    drawing.current = false;
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-9rem)] min-h-[28rem]">
      <PageHeader title="Whiteboard" description="Sketch ideas. The board is not saved.">
        <select aria-label="Brush size" className="minimal-input w-auto" value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))}>
          <option value="2">Thin Brush</option>
          <option value="4">Medium Brush</option>
          <option value="8">Thick Brush</option>
        </select>
        <input type="color" aria-label="Brush colour" className="w-11 h-11 rounded border border-border bg-card cursor-pointer p-1" value={color} onChange={(e) => setColor(e.target.value)} />
        <button type="button" className="btn-secondary" onClick={clearCanvas}>Clear Board</button>
      </PageHeader>

      <div className="flex-1 min-h-0 minimal-card p-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          aria-label="Drawing board"
          onPointerDown={start}
          onPointerMove={draw}
          onPointerUp={stop}
          onPointerCancel={stop}
          className="w-full h-full cursor-crosshair rounded-lg touch-none"
        />
      </div>
    </div>
  );
}
