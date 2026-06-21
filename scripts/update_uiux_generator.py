import re

with open('src/components/uiux/UIUXGenerator.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace useEffect for localStorage loading
load_regex = r"  // Load from localStorage when strategyId changes\n  useEffect\(\(\) => \{\n    if \(selectedStrategyId\) \{\n      const loaded: Record<string, string> = \{\};\n      DOC_TYPES\.forEach\(doc => \{\n        const cached = localStorage\.getItem\(`spec_\$\{selectedStrategyId\}_\$\{doc\.id\}`\);\n        if \(cached\) \{\n          loaded\[doc\.id\] = cached;\n        \}\n      \}\);\n      setDocContents\(loaded\);\n\n      // Load UI config\n      const cachedUiConfig = localStorage\.getItem\(`ui_config_\$\{selectedStrategyId\}`\);\n      if \(cachedUiConfig\) \{\n        try \{\n          const parsed = JSON\.parse\(cachedUiConfig\);\n          setResult\(parsed\);\n          // Seed the customizer with structural tokens\n          if \(parsed\?\.ui_tokens\?\.border_radius\) setBorderRadius\(parsed\.ui_tokens\.border_radius\);\n          if \(parsed\?\.ui_tokens\?\.shadows\) setShadowStyle\(parsed\.ui_tokens\.shadows\);\n        \} catch \(e\) \{\}\n      \} else \{\n        setResult\(null\);\n      \}\n    \}\n  \}, \[selectedStrategyId\]\);"

load_replacement = """  // Load from database when strategyId changes
  useEffect(() => {
    if (!selectedStrategyId) return;
    const loadSavedDocs = async () => {
      const { data } = await supabase
        .from('uiux_documents')
        .select('*')
        .eq('strategy_id', selectedStrategyId);
        
      if (data && data.length > 0) {
        const loaded: Record<string, string> = {};
        let uiConfigParsed = null;
        
        data.forEach(doc => {
          if (doc.doc_type === 'system_config') {
             try { uiConfigParsed = JSON.parse(doc.content); } catch(e) {}
          } else {
             loaded[doc.doc_type] = doc.content;
          }
        });
        
        setDocContents(loaded);
        
        if (uiConfigParsed) {
          setResult(uiConfigParsed);
          if (uiConfigParsed?.ui_tokens?.border_radius) setBorderRadius(uiConfigParsed.ui_tokens.border_radius);
          if (uiConfigParsed?.ui_tokens?.shadows) setShadowStyle(uiConfigParsed.ui_tokens.shadows);
        } else {
          setResult(null);
        }
      } else {
        setDocContents({});
        setResult(null);
      }
    };
    loadSavedDocs();
  }, [selectedStrategyId]);"""

content = content.replace(re.search(load_regex, content).group(0), load_replacement)

# Replace doc saving logic
save_doc_regex = r"      setDocContents\(prev => \{\n        const next = \{ \.\.\.prev, \[docId\]: generatedText \};\n        localStorage\.setItem\(`spec_\$\{selectedStrategyId\}_\$\{docId\}`, generatedText\);\n        return next;\n      \}\);"

save_doc_replacement = """      setDocContents(prev => ({ ...prev, [docId]: generatedText }));
      await supabase.from('uiux_documents').upsert({
        project_id: strategyProjectId,
        strategy_id: selectedStrategyId,
        doc_type: docId,
        content: generatedText,
        updated_at: new Date().toISOString()
      }, { onConflict: 'strategy_id,doc_type' });"""

content = content.replace(re.search(save_doc_regex, content).group(0), save_doc_replacement)

# Replace config saving logic
save_config_regex = r"      setResult\(data\);\n      localStorage\.setItem\(`ui_config_\$\{selectedStrategyId\}`, JSON\.stringify\(data\)\);"

save_config_replacement = """      setResult(data);
      await supabase.from('uiux_documents').upsert({
        project_id: strategyProjectId,
        strategy_id: selectedStrategyId,
        doc_type: 'system_config',
        content: JSON.stringify(data),
        updated_at: new Date().toISOString()
      }, { onConflict: 'strategy_id,doc_type' });"""

content = content.replace(re.search(save_config_regex, content).group(0), save_config_replacement)

with open('src/components/uiux/UIUXGenerator.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print("Done")
