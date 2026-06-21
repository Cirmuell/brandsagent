import os

files_to_convert = [
    'src/components/dashboard/ConceptsList.tsx',
    'src/components/dashboard/GuidesList.tsx'
]

for filepath in files_to_convert:
    try:
        # Read as utf-16le
        with open(filepath, 'r', encoding='utf-16le') as f:
            content = f.read()
        
        # If it's ConceptsList.tsx, let's also remove the training_files logic
        if 'ConceptsList.tsx' in filepath:
            target = r"""    const concept = concepts.find(c => c.id === id);
    if (concept?.image_url && concept.image_url.includes('/training_files/')) {
      const match = concept.image_url.match(/\/training_files\/(.+)$/);
      if (match) await supabase.storage.from('training_files').remove([match[1]]);
    }
    const { error } = await supabase.from('design_concepts').delete().eq('id', id);"""
            replacement = """    const { error } = await supabase.from('design_concepts').delete().eq('id', id);"""
            
            lines = content.split('\n')
            new_lines = []
            skip = False
            for line in lines:
                if "const concept = concepts.find(c => c.id === id);" in line:
                    skip = True
                elif skip and "const { error } = await supabase.from('design_concepts').delete().eq('id', id);" in line:
                    skip = False
                    new_lines.append(line)
                elif not skip:
                    new_lines.append(line)
            content = '\n'.join(new_lines)
            
        print(f"Converting {filepath} to UTF-8...")
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
            
    except Exception as e:
        print(f"Error processing {filepath}: {e}")
