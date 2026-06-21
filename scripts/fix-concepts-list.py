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

if target in content:
    content = content.replace(target, replacement)
else:
    print("Target not found, falling back to regex")
    content = re.sub(r"const concept = concepts\.find\(c => c\.id === id\);\s+if \(concept\?\.image_url && concept\.image_url\.includes\('/training_files/'\)\) \{\s+const match = concept\.image_url\.match\(/\\/training_files\\/\(\.\+\)\$\/\);\s+if \(match\) await supabase\.storage\.from\('training_files'\)\.remove\(\[match\[1\]\]\);\s+\}\s+const { error } = await supabase\.from\('design_concepts'\)\.delete\(\)\.eq\('id', id\);", replacement, content)

with open('src/components/dashboard/ConceptsList.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
