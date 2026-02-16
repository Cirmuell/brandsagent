import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Canvas as FabricCanvas, Rect, Circle, IText, FabricImage } from 'fabric';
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
  Move,
} from 'lucide-react';
import type { DesignConcept } from './types';

interface VectorEditorProps {
  concept: DesignConcept;
  onBack: () => void;
}

type Tool = 'select' | 'move' | 'rect' | 'circle' | 'text';

export function VectorEditor({ concept, onBack }: VectorEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<FabricCanvas | null>(null);
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [fillColor, setFillColor] = useState('#000000');
  const [zoom, setZoom] = useState(1);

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

    // Add initial text from concept
    const title = new IText(concept.title || 'Brand Logo', {
      left: 120,
      top: 170,
      fontSize: 28,
      fontFamily: 'Inter',
      fontWeight: '900',
      fill: '#000000',
    });
    canvas.add(title);

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, [concept]);

  const addRect = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const rect = new Rect({
      left: 100,
      top: 100,
      width: 80,
      height: 80,
      fill: fillColor,
      strokeWidth: 0,
    });
    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor]);

  const addCircle = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const circle = new Circle({
      left: 140,
      top: 140,
      radius: 40,
      fill: fillColor,
      strokeWidth: 0,
    });
    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor]);

  const addText = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const text = new IText('Text', {
      left: 150,
      top: 200,
      fontSize: 20,
      fontFamily: 'Inter',
      fill: fillColor,
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.renderAll();
    setActiveTool('select');
  }, [fillColor]);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    active.forEach(obj => canvas.remove(obj));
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

  const applyColorToSelected = useCallback((color: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setFillColor(color);
    const active = canvas.getActiveObject();
    if (active) {
      active.set('fill', color);
      canvas.renderAll();
    }
  }, []);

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

  const toolActions: Record<Tool, () => void> = {
    select: () => setActiveTool('select'),
    move: () => setActiveTool('move'),
    rect: addRect,
    circle: addCircle,
    text: addText,
  };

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
        <CardContent className="p-2">
          <div className="flex items-center gap-1 flex-wrap">
            {([
              { tool: 'select' as Tool, icon: MousePointer, label: 'Select' },
              { tool: 'move' as Tool, icon: Move, label: 'Move' },
              { tool: 'rect' as Tool, icon: Square, label: 'Rectangle' },
              { tool: 'circle' as Tool, icon: CircleIcon, label: 'Circle' },
              { tool: 'text' as Tool, icon: TypeIcon, label: 'Text' },
            ]).map(({ tool, icon: Icon, label }) => (
              <Button
                key={tool}
                variant={activeTool === tool ? 'default' : 'ghost'}
                size="sm"
                onClick={toolActions[tool]}
                title={label}
                className="h-8 w-8 p-0"
              >
                <Icon className="h-3.5 w-3.5" />
              </Button>
            ))}

            <div className="w-px h-6 bg-border mx-1" />

            {/* Color picker */}
            <label className="cursor-pointer" title="Fill Color">
              <div
                className="h-8 w-8 border border-border flex items-center justify-center"
                style={{ backgroundColor: fillColor }}
              >
                <Palette className="h-3 w-3" style={{ color: fillColor === '#000000' ? '#fff' : '#000' }} />
              </div>
              <input
                type="color"
                value={fillColor}
                onChange={(e) => applyColorToSelected(e.target.value)}
                className="sr-only"
              />
            </label>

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
          </div>
        </CardContent>
      </Card>

      {/* Canvas */}
      <Card className="overflow-hidden">
        <CardContent className="p-0 flex items-center justify-center bg-muted/30">
          <canvas ref={canvasRef} />
        </CardContent>
      </Card>

      {/* Concept info */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
            Concept Brief
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">{concept.rationale}</p>
        </CardContent>
      </Card>
    </div>
  );
}
