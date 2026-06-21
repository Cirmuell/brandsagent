import re

with open('src/components/studio/ConceptGeneration.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Add uploadingVariant state
state_match = re.search(r'const \[uploadingFor, setUploadingFor\] = useState<string \| null>\(null\);', content)
if state_match and 'const [uploadingVariant' not in content:
    content = content[:state_match.end()] + '\n  const [uploadingVariant, setUploadingVariant] = useState<string | null>(null);' + content[state_match.end():]

# Add handleVariantUpload method
upload_match = re.search(r'const handleLogoUpload = async \(conceptId: string, file: File\) => {.*?\n  };', content, re.DOTALL)
if upload_match and 'const handleVariantUpload' not in content:
    variant_func = """
  const handleVariantUpload = async (conceptId: string, variantKey: string, file: File) => {
    setUploadingVariant(`${conceptId}-${variantKey}`);
    try {
      const filePath = `logos/${conceptId}/variants/${variantKey}-${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from('training_files').upload(filePath, file);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('training_files').getPublicUrl(filePath);

      const currentConcept = savedConcepts.find(c => c.id === conceptId);
      if (!currentConcept) throw new Error('Concept not found');
      
      const currentVectorData = currentConcept.vector_data || {};
      const currentVariants = currentVectorData.variants || {};
      const newVariants = { ...currentVariants, [variantKey]: publicUrl };
      const newVectorData = { ...currentVectorData, variants: newVariants };

      const { error: dbError } = await supabase.from('design_concepts').update({ vector_data: newVectorData }).eq('id', conceptId);
      if (dbError) throw dbError;

      if (selectedConcept && selectedConcept.id === conceptId) {
        setSelectedConcept({ ...selectedConcept, vector_data: newVectorData } as SavedConcept);
      }
      
      // toast({ title: 'Variant Uploaded', description: `${variantKey} has been successfully added.` });
    } catch (err: any) {
      console.error('Variant upload error:', err);
      // toast({ title: 'Upload Failed', description: err.message, variant: 'destructive' });
    } finally {
      setUploadingVariant(null);
      await fetchSavedConcepts(projectId);
    }
  };
"""
    content = content[:upload_match.end()] + '\n' + variant_func + content[upload_match.end():]

# JSX replacement for selectedConcept
# Look for the start of the return in the selectedConcept block
start_idx = content.find('    return (\n      <div className="space-y-4">\n        <Button variant="ghost"')
if start_idx != -1:
    end_idx = content.find('    );\n  }\n\n  const strategyLabel = (s: StrategyOption) => {')
    if end_idx != -1:
        # We replace the entire block
        new_jsx = """    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => setSelectedConcept(null)} className="gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Concepts
        </Button>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {meta.logo_type && <Badge variant="outline" className="text-[9px]">{meta.logo_type}</Badge>}
                      <h3 className="text-lg font-black tracking-tight">{selectedConcept.title}</h3>
                    </div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Concept Detail</p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <Button
                      size="sm"
                      variant={selectedConcept.status === 'selected' ? 'secondary' : 'default'}
                      onClick={() => handleSelectPreferred(selectedConcept.id)}
                      className="text-xs gap-1 h-7 px-2"
                    >
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      {selectedConcept.status === 'selected' ? 'Preferred Visual' : 'Set as Preferred'}
                    </Button>
                    <Badge variant={selectedConcept.status === 'selected' ? 'default' : 'outline'}>
                      {selectedConcept.status}
                    </Badge>
                    <StyleGuideExport 
                      visuals={singleVisuals} 
                      conceptImages={selectedConcept.image_url ? { 0: selectedConcept.image_url } : {}} 
                      projectName={brandStrategy ? strategyLabel(brandStrategy) : 'Brand'} 
                    />
                  </div>
                </div>

                {/* Uploaded Logo Image */}
                {selectedConcept.image_url && (
                  <div className="border border-border rounded-sm p-4 flex justify-center bg-muted/20">
                    <img src={selectedConcept.image_url} alt={selectedConcept.title || 'Logo'} className="max-h-40 object-contain" />
                  </div>
                )}

                {/* Description */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Description</p>
                  <p className="text-sm leading-relaxed">{selectedConcept.description}</p>
                </div>

                {/* Strategic Rationale */}
                <div className="border-t border-border pt-3">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Strategic Rationale</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{selectedConcept.rationale}</p>
                </div>

                {/* Visual Elements */}
                {meta.visual_elements && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Visual Elements</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.visual_elements}</p>
                  </div>
                )}

                {/* Shape Psychology */}
                {meta.shape_psychology && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Shape Psychology</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.shape_psychology}</p>
                  </div>
                )}

                {meta.psychological_impact && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Psychological Impact</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.psychological_impact}</p>
                  </div>
                )}

                {/* Best Use Cases */}
                {meta.use_cases && (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Best Use Cases</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">{meta.use_cases}</p>
                  </div>
                )}

                {/* Recommended Palette */}
                {Array.isArray(colors) && colors.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5" /> Recommended Palette
                      </p>
                      {!isEditingPalette && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 gap-1" onClick={() => {
                          setIsEditingPalette(true);
                          setEditingColors(colors.map(c => ({
                            hex: c.hex || '#000000',
                            name: c.name || 'Color Name',
                            role: c.role || 'Primary',
                            psychology: c.psychology || '',
                            rgb: c.rgb || hexToRgb(c.hex || '#000000'),
                            cmyk: c.cmyk || hexToCmyk(c.hex || '#000000')
                          })));
                        }}>
                          Edit Palette
                        </Button>
                      )}
                    </div>

                    {isEditingPalette ? (
                      <div className="space-y-4 border border-border p-4 rounded-md bg-muted/20">
                        <div className="space-y-3">
                          {editingColors.map((color, i) => (
                            <div key={i} className="flex flex-col sm:flex-row gap-3 items-start sm:items-center p-3 rounded-md border border-border bg-card">
                              {/* Color Picker & Hex Code */}
                              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                                <input
                                  type="color"
                                  value={color.hex}
                                  onChange={(e) => handleColorChange(i, 'hex', e.target.value)}
                                  onBlur={(e) => autoNameColor(i, e.target.value)}
                                  className="w-8 h-8 rounded-sm cursor-pointer border border-border p-0 bg-transparent shrink-0"
                                />
                                <input
                                  type="text"
                                  value={color.hex}
                                  onChange={(e) => handleColorChange(i, 'hex', e.target.value)}
                                  onBlur={(e) => autoNameColor(i, e.target.value)}
                                  placeholder="#000000"
                                  className="h-8 w-20 rounded-md border border-input bg-background px-2 py-1 text-xs shadow-sm font-mono uppercase"
                                />
                              </div>

                              {/* Name & Role */}
                              <div className="grid grid-cols-2 gap-2 flex-1 w-full sm:w-auto">
                                <input
                                  type="text"
                                  value={namingIndexes[i] ? 'AI Naming...' : color.name}
                                  onChange={(e) => handleColorChange(i, 'name', e.target.value)}
                                  placeholder={namingIndexes[i] ? 'AI Naming...' : 'Color Name'}
                                  disabled={namingIndexes[i]}
                                  className="h-8 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm disabled:opacity-70"
                                />
                                <Select
                                  value={color.role}
                                  onValueChange={(val) => handleColorChange(i, 'role', val)}
                                  disabled={namingIndexes[i]}
                                >
                                  <SelectTrigger className="h-8 text-xs">
                                    <SelectValue placeholder="Role" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="Primary">Primary</SelectItem>
                                    <SelectItem value="Secondary">Secondary</SelectItem>
                                    <SelectItem value="Accent">Accent</SelectItem>
                                    <SelectItem value="Neutral">Neutral</SelectItem>
                                    <SelectItem value="Background">Background</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Psychology/Rationale */}
                              <div className="w-full sm:flex-1">
                                <input
                                  type="text"
                                  value={namingIndexes[i] ? 'Generating brand rationale...' : (color.psychology || '')}
                                  onChange={(e) => handleColorChange(i, 'psychology', e.target.value)}
                                  placeholder={namingIndexes[i] ? 'Generating brand rationale...' : 'Psychological association...'}
                                  disabled={namingIndexes[i]}
                                  className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm disabled:opacity-70"
                                />
                              </div>

                              {/* Delete Button */}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0 self-end sm:self-center p-0"
                                onClick={() => handleRemoveColor(i)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))}
                        </div>

                        {/* Add Color & Info Alert */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleAddColor}
                              disabled={isCompletingPalette}
                              className="text-xs h-8"
                            >
                              Add Custom Color
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={handleCompletePalette}
                              disabled={isCompletingPalette || editingColors.length < 2 || editingColors.length > 3}
                              className="text-xs gap-1 h-8"
                            >
                              {isCompletingPalette ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              Complete Palette ({editingColors.length}/3 colors)
                            </Button>
                          </div>
                          {editingColors.length >= 2 && editingColors.length <= 3 ? (
                            <span className="text-[10px] text-muted-foreground">
                              Ready to auto-complete the rest of your 5-color palette!
                            </span>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              Add/remove colors. Enter exactly 2 or 3 colors to enable AI completion.
                            </span>
                          )}
                        </div>

                        {/* Actions: Save / Cancel */}
                        <div className="flex gap-2 justify-end pt-3 border-t border-border mt-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditingPalette(false)}
                            disabled={isCompletingPalette}
                            className="text-xs h-8"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={handleSavePalette}
                            disabled={isCompletingPalette || editingColors.length === 0}
                            className="text-xs h-8"
                          >
                            Save Palette
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
                          {colors.map((color: any, i: number) => (
                            <div key={i} className="flex flex-col gap-1.5 p-2 rounded-md border border-border bg-card hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => {
                              navigator.clipboard.writeText(color.hex);
                              // toast({ title: 'Copied', description: `${color.hex} copied to clipboard.` });
                            }}>
                              <div className="w-full aspect-square rounded-sm shadow-sm" style={{ backgroundColor: color.hex }} />
                              <div className="flex flex-col">
                                <span className="text-[10px] font-bold truncate" title={color.name}>{color.name}</span>
                                <span className="text-[9px] text-muted-foreground uppercase">{color.role}</span>
                                <span className="text-[10px] font-mono mt-1">{color.hex}</span>
                                {color.rgb && <span className="text-[8px] font-mono text-muted-foreground">{color.rgb}</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="space-y-1.5">
                          {colors.map((color: any, i: number) => (
                            <div key={i} className="flex gap-2 items-start">
                              <div className="w-3 h-3 shrink-0 mt-0.5 border border-border rounded-sm" style={{ backgroundColor: color.hex }} />
                              <div>
                                <span className="text-[9px] font-bold">{color.name}</span>
                                <p className="text-[9px] text-muted-foreground leading-relaxed">{color.psychology || `${color.role} color`}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Typography Direction */}
                {typo.display && (
                  <div className="border-t border-border pt-3">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
                        <Type className="h-3.5 w-3.5" /> Typography Direction
                      </p>
                      {!isEditingTypography && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 gap-1" onClick={() => {
                          setIsEditingTypography(true);
                          setEditingTypography({
                            display: typo.display || '',
                            display_weight: typo.display_weight || '',
                            body: typo.body || '',
                            body_weight: typo.body_weight || '',
                            tracking: typo.tracking || '',
                            hierarchy_example: typo.hierarchy_example || '',
                            rationale: typo.rationale || ''
                          });
                        }}>
                          Edit Typography
                        </Button>
                      )}
                    </div>

                    {isEditingTypography ? (
                      <div className="space-y-4 border border-border p-4 rounded-md bg-muted/20">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Display/Heading Font */}
                          <div className="space-y-2 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Display / Headings</p>
                            <div className="space-y-1.5">
                              <label className="text-[9px] text-muted-foreground block">Font Name (Google Fonts)</label>
                              <input
                                type="text"
                                value={editingTypography.display || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, display: e.target.value })}
                                placeholder="e.g. Playfair Display"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                            <div className="space-y-1.5 mt-2">
                              <label className="text-[9px] text-muted-foreground block">Font Weight</label>
                              <input
                                type="text"
                                value={editingTypography.display_weight || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, display_weight: e.target.value })}
                                placeholder="e.g. 800 or Black"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                          </div>

                          {/* Body/Reading Font */}
                          <div className="space-y-2 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Body / Reading</p>
                            <div className="space-y-1.5">
                              <label className="text-[9px] text-muted-foreground block">Font Name (Google Fonts)</label>
                              <input
                                type="text"
                                value={editingTypography.body || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, body: e.target.value })}
                                placeholder="e.g. Inter"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                            <div className="space-y-1.5 mt-2">
                              <label className="text-[9px] text-muted-foreground block">Font Weight</label>
                              <input
                                type="text"
                                value={editingTypography.body_weight || ''}
                                onChange={(e) => setEditingTypography({ ...editingTypography, body_weight: e.target.value })}
                                placeholder="e.g. 400 or Regular"
                                className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Tracking & Hierarchy Example */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Recommended Tracking</label>
                            <input
                              type="text"
                              value={editingTypography.tracking || ''}
                              onChange={(e) => setEditingTypography({ ...editingTypography, tracking: e.target.value })}
                              placeholder="e.g. Tightly kerned (-2%)"
                              className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Hierarchy Example Text</label>
                            <input
                              type="text"
                              value={editingTypography.hierarchy_example || ''}
                              onChange={(e) => setEditingTypography({ ...editingTypography, hierarchy_example: e.target.value })}
                              placeholder="e.g. Bold headings and clean reading copy."
                              className="h-8 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-sm"
                            />
                          </div>
                        </div>

                        {/* Rationale */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest block">Typography Rationale</label>
                            <Button
                              variant="ghost"
                              size="sm"
                              type="button"
                              className="h-5 text-[9px] px-1 text-primary hover:bg-transparent hover:underline"
                              onClick={() => autoExplainTypography(editingTypography)}
                              disabled={isNamingTypography || !editingTypography.display || !editingTypography.body}
                            >
                              Auto-generate Rationale
                            </Button>
                          </div>
                          <textarea
                            value={isNamingTypography ? 'Generating brand typography rationale...' : (editingTypography.rationale || '')}
                            onChange={(e) => setEditingTypography({ ...editingTypography, rationale: e.target.value })}
                            placeholder={isNamingTypography ? 'Generating brand typography rationale...' : 'Why this pairing works for the brand...'}
                            disabled={isNamingTypography}
                            rows={3}
                            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs shadow-sm disabled:opacity-70"
                          />
                        </div>

                        {/* Actions: Save / Cancel */}
                        <div className="flex gap-2 justify-end pt-3 border-t border-border mt-4">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsEditingTypography(false)}
                            disabled={isNamingTypography}
                            className="text-xs h-8"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={handleSaveTypography}
                            disabled={isNamingTypography}
                            className="text-xs h-8"
                          >
                            Save Typography
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                          <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Display / Headings</p>
                            <p className="text-xl font-bold truncate" style={{ fontFamily: `"${typo.display}", sans-serif`, fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.display}</p>
                            <p className="text-[10px] text-muted-foreground">Weight: {typo.display_weight || 'Bold'}</p>
                          </div>
                          <div className="space-y-1 p-3 rounded-md border border-border bg-card">
                            <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Body / Reading</p>
                            <p className="text-lg truncate" style={{ fontFamily: `"${typo.body}", sans-serif`, fontWeight: typo.body_weight ? parseInt(typo.body_weight) || 400 : 400 }}>{typo.body}</p>
                            <p className="text-[10px] text-muted-foreground">Weight: {typo.body_weight || 'Regular'}</p>
                          </div>
                        </div>
                        {typo.tracking && (
                          <p className="text-[10px] text-muted-foreground mb-2"><strong className="text-foreground">Recommended Tracking:</strong> {typo.tracking}</p>
                        )}
                        {typo.hierarchy_example && (
                          <div className="p-4 rounded-md border border-border bg-muted/20 mb-3">
                            <h1 style={{ fontFamily: `"${typo.display}", sans-serif`, fontSize: '24px', margin: '0 0 8px', fontWeight: typo.display_weight ? parseInt(typo.display_weight) || 800 : 800 }}>{typo.hierarchy_example}</h1>
                            <p style={{ fontFamily: `"${typo.body}", sans-serif`, fontSize: '13px', margin: 0, lineHeight: 1.6, color: 'hsl(var(--foreground))' }}>This paragraph demonstrates how the body copy flows beneath the main heading. It shows the balance and contrast between the chosen typefaces.</p>
                          </div>
                        )}
                        {typo.rationale && (
                          <p className="text-[11px] text-muted-foreground leading-relaxed">{typo.rationale}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardContent className="p-5 space-y-4">
                <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Generation & Analysis</p>
                <div className="flex flex-col gap-3">
                  {/* Generate Logo Image */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 w-full justify-start"
                    onClick={() => generateLogoImage(selectedConcept)}
                    disabled={generatingLogoFor === selectedConcept.id}
                  >
                    {generatingLogoFor === selectedConcept.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    {generatingLogoFor === selectedConcept.id ? 'Generating...' : 'Generate Logo Image'}
                  </Button>

                  {/* Generate Iconography */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 w-full justify-start"
                    onClick={() => generateIcons(selectedConcept)}
                    disabled={generatingIconsFor === selectedConcept.id}
                  >
                    {generatingIconsFor === selectedConcept.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Grid3X3 className="h-4 w-4" />
                    )}
                    {generatingIconsFor === selectedConcept.id ? 'Generating...' : 'Generate Icons'}
                  </Button>

                  {/* Upload for Analysis */}
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleLogoUpload(selectedConcept.id, file);
                      }}
                    />
                    <Button variant="outline" size="sm" className="gap-1.5 w-full justify-start pointer-events-none" asChild>
                      <span>
                        {uploadingFor === selectedConcept.id || analyzingLogo ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        {analyzingLogo ? 'Analyzing...' : 'Upload for Analysis'}
                      </span>
                    </Button>
                  </label>

                  {existingAnalysis && (
                    <Button variant="outline" size="sm" className="gap-1.5 w-full justify-start" onClick={() => setAnalysisResult(existingAnalysis)}>
                      <Eye className="h-4 w-4" /> View Analysis
                    </Button>
                  )}
                </div>

                {/* Generated Icons */}
                {(iconsResult[selectedConcept.id] || meta.icons_url) && (
                  <div className="pt-3">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2 flex items-center gap-1.5">
                      <Grid3X3 className="h-3.5 w-3.5" /> Brand Iconography
                    </p>
                    <div className="border border-border rounded-sm p-3 bg-muted/20">
                      <img
                        src={iconsResult[selectedConcept.id] || meta.icons_url}
                        alt="Brand icons"
                        className="w-full object-contain"
                      />
                    </div>
                  </div>
                )}
                
                <div className="pt-2">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-1">Created</p>
                  <p className="text-xs text-muted-foreground">{new Date(selectedConcept.created_at).toLocaleDateString()}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Logo Systems & Variants</p>
                  <p className="text-[10px] text-muted-foreground">Upload variants to be included in brand guide generations.</p>
                </div>
                
                <div className="space-y-3">
                  {[
                    { key: 'primary', label: 'Primary', desc: 'Main logo with full design and tagline.' },
                    { key: 'secondary', label: 'Secondary', desc: 'Alternate layout for flexible usage.' },
                    { key: 'submark', label: 'Submarks', desc: 'Simplified symbol for smaller spaces.' },
                    { key: 'wordmark', label: 'Wordmark', desc: 'Text-only logo using brand font.' },
                    { key: 'stacked', label: 'Stacked', desc: 'Vertical version for tighter spaces.' },
                    { key: 'favicon', label: 'Favicon', desc: 'Tiny icon for browser tabs.' },
                  ].map(variant => (
                    <div key={variant.key} className="border border-border rounded-md p-3 space-y-2 bg-muted/10">
                      <div>
                        <p className="text-xs font-bold text-foreground">{variant.label}</p>
                        <p className="text-[10px] text-muted-foreground">{variant.desc}</p>
                      </div>
                      
                      {meta.variants?.[variant.key] ? (
                        <div className="flex items-center gap-2">
                          <div className="w-10 h-10 border border-border rounded-sm bg-white overflow-hidden flex items-center justify-center shrink-0">
                            <img src={meta.variants[variant.key]} alt={variant.label} className="w-full h-full object-contain p-1" />
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-7 text-[10px] px-2 text-destructive hover:bg-destructive/10"
                            onClick={async () => {
                              try {
                                const newVariants = { ...meta.variants };
                                delete newVariants[variant.key];
                                const newVectorData = { ...meta, variants: newVariants };
                                await supabase.from('design_concepts').update({ vector_data: newVectorData }).eq('id', selectedConcept.id);
                                setSelectedConcept({ ...selectedConcept, vector_data: newVectorData } as SavedConcept);
                                // toast({ title: 'Variant Removed' });
                                await fetchSavedConcepts(projectId);
                              } catch (err: any) {
                                // toast({ title: 'Error', description: err.message, variant: 'destructive' });
                              }
                            }}
                          >
                            Remove
                          </Button>
                        </div>
                      ) : (
                        <label className="cursor-pointer w-full flex">
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleVariantUpload(selectedConcept.id, variant.key, file);
                            }}
                          />
                          <Button variant="outline" size="sm" className="h-7 w-full text-[10px] pointer-events-none" asChild>
                            <span>
                              {uploadingVariant === `${selectedConcept.id}-${variant.key}` ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Upload className="h-3 w-3 mr-1" />
                              )}
                              Upload {variant.label}
                            </span>
                          </Button>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>"""
        
        # We need to preserve the toast usages by replacing them properly if they were commented out in the python script.
        # It's better to just write to the python script directly.
        new_jsx = new_jsx.replace("// toast", "toast")
        content = content[:start_idx] + new_jsx + content[end_idx-1:]

with open('src/components/studio/ConceptGeneration.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
