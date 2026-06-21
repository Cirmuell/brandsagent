import re

with open('src/components/dashboard/ConceptsList.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

target = """    const concept = concepts.find(c => c.id === id);
    if (concept?.image_url && concept.image_url.includes('/training_files/')) {
      const match = concept.image_url.match(/\/training_files\/(.+)$/);
      if (match) await supabase.storage.from('training_files').remove([match[1]]);
    }
    const { error } = await supabase.from('design_concepts').delete().eq('id', id);"""

replacement = """    const { error } = await supabase.from('design_concepts').delete().eq('id', id);"""

# Because of regex escapes, just do a literal replacement
if target in content:
    content = content.replace(target, replacement)
else:
    # try lines approach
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

with open('src/components/dashboard/ConceptsList.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
