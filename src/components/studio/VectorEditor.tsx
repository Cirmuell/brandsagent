import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Canvas as FabricCanvas, Rect, Circle, IText, FabricImage, Path } from 'fabric';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ArrowLeft,
  MousePointer,
  Square,
  CircleIcon,
  TypeIcon,
  Palette,
  Download,
  Trash2,
  ZoomIn,
  ZoomOut,
  Undo2,
  Redo2,
  Layers,
  PenLine,
  Image as ImageIcon,
} from 'lucide-react';
import type { DesignConcept } from './types';

interface VectorEditorProps {
  concept: DesignConcept;
  onBack: () => void;
}

type Tool = 'select' | 'rect' | 'circle' | 'text' | 'pen';

export function VectorEditor({ concept, onBack }: VectorEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<FabricCanvas | null>(null);
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [fillColor, setFillColor] = useState('#000000');
  const [strokeColor, setStrokeColor] = useState('#000000');
  const [zoom, setZoom] = useState(1);
  const [layers, setLayers] = useState<string[]>([]);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const isRestoringRef = useRef(false);

  const saveHistory = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || isRestoringRef.current) return;
    const json = JSON.stringify(canvas.toJSON());
    // Truncate future if we branched
    historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
    historyRef.current.push(json);
    historyIndexRef.current = historyRef.current.length - 1;
  }, []);

  const refreshLayers = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const objs = canvas.getObjects().map((o: any, i: number) => {
      const type = o.type || 'object';
      const label = o.text ? `Text: "${o.text.slice(0, 12)}"` : `${type.charAt(0).toUpperCase() + type.slice(1)} ${i + 1}`;
      return label;
    });
    setLayers([...objs].reverse());
  }, []);

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = new FabricCanvas(canvasRef.current, {
      width: 400,
      height: 400,
      backgroundColor: '#ffffff',
      selection: true,
    });

    fabricRef.current = canvas;

    const loadContent = async () => {
      // If the concept has a generated image, load it onto the canvas
      if (concept.image_url) {
        try {
          const img = await FabricImage.fromURL(concept.image_url, { crossOrigin: 'anonymous' });
          const scale = Math.min(380 / (img.width || 400), 380 / (img.height || 400));
          img.set({
            scaleX: scale,
            scaleY: scale,
            left: (400 - (img.width || 400) * scale) / 2,
            top: (400 - (img.height || 400) * scale) / 2,
          });
          canvas.add(img);
          canvas.renderAll();
          refreshLayers();
          saveHistory();
          return;
        } catch (e) {
          console.warn('Could not load concept image:', e);
        }
      }

      // Fallback: title text
      const title = new IText(concept.title || 'Brand Logo', {
        left: 120,
        top: 170,
        fontSize: 28,
        fontFamily: 'Inter',
        fontWeight: '900',
        fill: '#000000',
      });
      canvas.add(title);
      canvas.renderAll();
      refreshLayers();
      saveHistory();
    };

    loadContent();

    canvas.on('object:added', () => { saveHistory(); refreshLayers(); });
    canvas.on('object:modified', () => { saveHistory(); refreshLayers(); });
    canvas.on('object:removed', () => { saveHistory(); refreshLayers(); });

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, [concept]);

  // Pen drawing mode
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (activeTool === 'pen') {
      canvas.isDrawingMode = true;
      canvas.freeDrawingBrush.color = fillColor;
      canvas.freeDrawingBrush.width = 3;
    } else {
      canvas.isDrawingMode = false;
    }
  }, [activeTool, fillColor]);

  const addRect = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const rect = new Rect({
      left: 100, top: 100, width: 80, height: 80,
      fill: fillColor, stroke: strokeColor, strokeWidth: 1,
    });
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor, strokeColor]);

  const addCircle = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const circle = new Circle({
      left: 140, top: 140, radius: 40,
      fill: fillColor, stroke: strokeColor, strokeWidth: 1,
    });
    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor, strokeColor]);

  const addText = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const text = new IText('Text', {
      left: 150, top: 200, fontSize: 20, fontFamily: 'Inter', fill: fillColor,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor]);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.getActiveObjects().forEach(obj => canvas.remove(obj));
    canvas.discardActiveObject();
    canvas.renderAll();
  }, []);

  const handleZoom = useCallback((direction: 'in' | 'out') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const newZoom = direction === 'in' ? Math.min(zoom * 1.2, 3) : Math.max(zoom / 1.2, 0.3);
    canvas.setZoom(newZoom);
    setZoom(newZoom);
    canvas.renderAll();
  }, [zoom]);

  const applyFillToSelected = useCallback((color: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setFillColor(color);
    if (activeTool === 'pen' && canvas.freeDrawingBrush) {
      canvas.freeDrawingBrush.color = color;
    }
    const active = canvas.getActiveObject();
    if (active) {
      active.set('fill', color);
      canvas.renderAll();
    }
  }, [activeTool]);

  const applyStrokeToSelected = useCallback((color: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setStrokeColor(color);
    const active = canvas.getActiveObject();
    if (active) {
      active.set('stroke', color);
      canvas.renderAll();
    }
  }, []);

  const undo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    const canvas = fabricRef.current;
    if (!canvas) return;
    isRestoringRef.current = true;
    historyIndexRef.current -= 1;
    canvas.loadFromJSON(historyRef.current[historyIndexRef.current], () => {
      canvas.renderAll();
      refreshLayers();
      isRestoringRef.current = false;
    });
  }, [refreshLayers]);

  const redo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    const canvas = fabricRef.current;
    if (!canvas) return;
    isRestoringRef.current = true;
    historyIndexRef.current += 1;
    canvas.loadFromJSON(historyRef.current[historyIndexRef.current], () => {
      canvas.renderAll();
      refreshLayers();
      isRestoringRef.current = false;
    });
  }, [refreshLayers]);

  const moveLayer = useCallback((direction: 'up' | 'down') => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    if (direction === 'up') canvas.bringObjectForward(active);
    else canvas.sendObjectBackwards(active);
    canvas.renderAll();
    refreshLayers();
  }, [refreshLayers]);

  const downloadSVG = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const svg = canvas.toSVG();
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${concept.title?.replace(/\s+/g, '-').toLowerCase() || 'logo'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [concept.title]);

  const downloadPNG = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL({ format: 'png', multiplier: 2 });
    const a = document.createElement('a');
    a.href = url;
    a.download = `${concept.title?.replace(/\s+/g, '-').toLowerCase() || 'logo'}.png`;
    a.click();
  }, [concept.title]);

  const tools: { tool: Tool; icon: React.ElementType; label: string; action?: () => void }[] = [
    { tool: 'select', icon: MousePointer, label: 'Select' },
    { tool: 'rect', icon: Square, label: 'Rectangle', action: addRect },
    { tool: 'circle', icon: CircleIcon, label: 'Circle', action: addCircle },
    { tool: 'text', icon: TypeIcon, label: 'Text', action: addText },
    { tool: 'pen', icon: PenLine, label: 'Pen / Freehand' },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h3 className="text-sm font-bold">{concept.title}</h3>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Vector Workspace</p>
        </div>
      </div>

      {/* Toolbar */}
      <Card>
        <CardContent className="p-2 space-y-2">
          {/* Row 1: tools + zoom + undo/redo */}
          <div className="flex items-center gap-1 flex-wrap">
            {tools.map(({ tool, icon: Icon, label, action }) => (
              <Button
                key={tool}
                variant={activeTool === tool ? 'default' : 'ghost'}
                size="sm"
                onClick={() => { setActiveTool(tool); action?.(); }}
                title={label}
                className="h-8 w-8 p-0"
              >
                <Icon className="h-3.5 w-3.5" />
              </Button>
            ))}

            <div className="w-px h-6 bg-border mx-1" />

            <Button variant="ghost" size="sm" onClick={undo} className="h-8 w-8 p-0" title="Undo">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onClick={redo} className="h-8 w-8 p-0" title="Redo">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>

            <div className="w-px h-6 bg-border mx-1" />

            <Button variant="ghost" size="sm" onClick={() => handleZoom('in')} className="h-8 w-8 p-0" title="Zoom In">
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleZoom('out')} className="h-8 w-8 p-0" title="Zoom Out">
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>

            <div className="w-px h-6 bg-border mx-1" />

            <Button variant="ghost" size="sm" onClick={deleteSelected} className="h-8 w-8 p-0 text-destructive" title="Delete">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>

            <div className="flex-1" />

            <Button variant="outline" size="sm" onClick={downloadSVG} className="gap-1.5 text-xs h-8">
              <Download className="h-3 w-3" />
              SVG
            </Button>
            <Button variant="outline" size="sm" onClick={downloadPNG} className="gap-1.5 text-xs h-8">
              <Download className="h-3 w-3" />
              PNG
            </Button>
          </div>

          {/* Row 2: Color pickers + layer controls */}
          <div className="flex items-center gap-3 pt-1 border-t border-border">
            {/* Fill color */}
            <label className="cursor-pointer flex items-center gap-1.5" title="Fill Color">
              <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Fill</span>
              <div className="h-6 w-6 border border-border rounded-sm" style={{ backgroundColor: fillColor }} />
              <input type="color" value={fillColor} onChange={e => applyFillToSelected(e.target.value)} className="sr-only" />
            </label>

            {/* Stroke color */}
            <label className="cursor-pointer flex items-center gap-1.5" title="Stroke Color">
              <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Stroke</span>
              <div className="h-6 w-6 border-2 border-border rounded-sm bg-background" style={{ borderColor: strokeColor }} />
              <input type="color" value={strokeColor} onChange={e => applyStrokeToSelected(e.target.value)} className="sr-only" />
            </label>

            <div className="w-px h-5 bg-border mx-1" />

            {/* Layer order */}
            <div className="flex items-center gap-1">
              <Layers className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Layer</span>
              <Button variant="ghost" size="sm" onClick={() => moveLayer('up')} className="h-6 px-1.5 text-[10px]" title="Bring Forward">↑</Button>
              <Button variant="ghost" size="sm" onClick={() => moveLayer('down')} className="h-6 px-1.5 text-[10px]" title="Send Backward">↓</Button>
            </div>

            {activeTool === 'pen' && (
              <>
                <div className="w-px h-5 bg-border mx-1" />
                <span className="text-[10px] text-muted-foreground italic">Freehand drawing mode active</span>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Canvas */}
      <Card className="overflow-hidden">
        <CardContent className="p-0 flex items-center justify-center bg-muted/30">
          <canvas ref={canvasRef} />
        </CardContent>
      </Card>

      {/* Layer panel */}
      {layers.length > 0 && (
        <Card>
          <CardContent className="p-3 space-y-1.5">
            <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
              <Layers className="h-3 w-3" /> Layers ({layers.length})
            </p>
            <div className="space-y-0.5">
              {layers.map((label, i) => (
                <div key={i} className="flex items-center gap-2 px-2 py-1 rounded text-xs text-muted-foreground bg-muted/40">
                  <div className="h-2 w-2 rounded-sm bg-foreground/30" />
                  {label}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Concept info */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Concept Brief</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{concept.rationale}</p>
        </CardContent>
      </Card>
    </div>
  );
}
