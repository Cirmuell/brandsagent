import os

files_to_fix = [
    'src/components/dashboard/ConceptsList.tsx',
    'src/components/studio/ConceptGeneration.tsx',
    'src/components/studio/StyleGuideExport.tsx'
]

for filepath in files_to_fix:
    try:
        # Read as utf-16le
        with open(filepath, 'r', encoding='utf-16le') as f:
            content = f.read()
        
        # If it doesn't look like valid source code, maybe it's utf-8 already
        if "import " not in content and "from " not in content:
            print(f"{filepath} doesn't look like utf-16le, skipping.")
            continue
            
        print(f"Fixing {filepath}...")
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
    except Exception as e:
        print(f"Error processing {filepath}: {e}")
