import re

def convert_hex(m):
    rgba=bytes.fromhex(m[1])
    return 'rgba(%d,%d,%d,%.3f)'%(*rgba[:3],rgba[3]/255)
def convert_colors(s):
    return re.sub(r'#([0-9a-fA-F]{8})\b',convert_hex,s)
def expand(selector):
    expr=selector.replace(':not(:disabled,.primary)',':not(:disabled):not(.primary)').replace(':focus-visible',':focus').replace(':focus-within',':focus')
    m=re.search(r':is\(((?:[^()]|\([^()]*\))*)\)',expr)
    if not m:
        yield from [n.strip() for n in expr.split(',') if n.strip() and not any(k in n for k in [':has(', '::backdrop','::placeholder'])]
    else:
        for choice in m[1].split(','):
            yield from expand(expr[:m.start()]+choice+expr[m.end():])

def prepare(css):
    css=convert_colors(re.sub(r'/\*.*?\*/','',css,flags=re.S))
    css=re.sub(r'@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}', '', css)
    roots=re.findall(r':root[^{]*\{([^}]*)\}',css)[:3]
    themes=[{n:v.strip() for n,v in re.findall(r'--([\w-]+):([^;}]+)',r)} for r in roots]
    themes[0]['gutter']='20px'
    rules=[]
    for x in re.finditer(r'([^{}]+)\{([^{}]+)\}',css):
        selector,props=x[1].strip(),x[2].strip()
        if selector.startswith(':root') and '--' in props and 'var(' not in props: continue
        sels=','.join(dict.fromkeys(expand(selector)))
        if not sels:continue
        decl=[]
        def add(k,v):decl.append(k+':'+v)
        for field in props.split(';'):
            if ':' not in field:continue
            k,v=[p.strip() for p in field.split(':',1)]
            if k.startswith(('grid','--','container','gap','accent-color','place-','color-scheme','color-adjust','forced-color-adjust','scrollbar-','isolation','aspect-ratio')) or re.search(r'dvh|cqh|cqw|var\(--(?:tone|band|aspect|check|editor-\w+|figure-[\w-]+)\)',v):continue
            if k=='display' and v in ('grid','inline-grid'): v='block' if v=='grid' else 'inline-block'
            if k=='inset':
                for side in ('top','left','bottom','right'):add(side,v)
                continue
            k=k.replace('inline-start','left').replace('inline-end','right').replace('block-start','top').replace('block-end','bottom')
            v=re.sub(r'clamp\(([^,]*),([^,]*),([^)]*)\)',lambda m:m[1] if 'padding' in k else m[3],v)
            if k.endswith(('-inline','-block')):
                a,b=('left','right') if 'inline' in k else ('top','bottom')
                pre=k.rsplit('-',1)[0]
                add(pre+'-'+a,v.split()[0]); add(pre+'-'+b,v.split()[-1]);continue
            m=re.fullmatch(r'min\((\d+px),\s*(.*)\)',v)
            if m:
                if k=='width':add('max-width',m[2])
                v=m[1]
            if 'min(' in v or 'max(' in v:continue
            if k=='font-weight' or k=='font':
                v=re.sub(r'^\d{3}\b',lambda m:str((int(m[0])+50)//100*100),v)
            if k=='flex' and v=='1':v='1 1 0%'
            if k=='translate':k='transform';v='translate('+','.join(v.split())+')'
            if k in ('align-items','justify-content') and v in ('start','end'):v='flex-'+v
            if k=='overflow-wrap':k='word-wrap';v='break-word'
            if k in ('touch-action','user-select'):add('-ms-'+k,v)
            add(k,v)
        if decl:rules.append(sels+'{'+(';'.join(decl))+'}')
    return themes,'\n'.join(rules)

def add_ms_flex(css):
    # Keep original declarations for IE 11 and the 2012 -ms- spellings for IE 10.
    name_map={'flex':'-ms-flex','flex-wrap':'-ms-flex-wrap','flex-direction':'-ms-flex-direction',
              'flex-basis':'-ms-flex-preferred-size','flex-grow':'-ms-flex-positive',
              'flex-shrink':'-ms-flex-negative','order':'-ms-flex-order','align-self':'-ms-flex-item-align',
              'align-items':'-ms-flex-align','justify-content':'-ms-flex-pack'}
    align_map={'space-between':'justify','space-around':'distribute','flex-start':'start','flex-end':'end'}
    def prop(m):
        k,v=m[1],m[2].strip()
        if k=='display':
            if v not in ('flex','inline-flex'):return m[0]
            return 'display:-ms-'+v+'box;'+m[0]
        return name_map[k]+':'+align_map.get(v,v)+';'+m[0]
    return re.sub(r'(?<=[{;])(display|'+('|'.join(name_map))+r'):([^;}]+)',prop,css)
