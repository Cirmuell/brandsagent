import os

filepath = 'src/components/dashboard/ConceptsList.tsx'

with open(filepath, 'r', encoding='utf-8-sig') as f:
    content = f.read()

# Try lines approach to remove the training_files code block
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

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)
