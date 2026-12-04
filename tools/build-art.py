# Builds the profile README artwork (sunset palette taken from the avatar).
import pathlib
A = pathlib.Path(__file__).resolve().parent.parent / "assets"
F = "font-family=\"-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif\""
M = "font-family=\"ui-monospace,SFMono-Regular,Menlo,Consolas,monospace\""

def T(x, y, s, size, fill="#FFF1E2", w=400, font=F, extra=""):
    s = s.replace("&", "&amp;")
    return f'<text x="{x}" y="{y}" {font} font-size="{size}" font-weight="{w}" fill="{fill}" {extra}>{s}</text>'

def svg(name, w, h, body, label):
    (A / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{body}</svg>\n')

# Hero: sky, sun, horizon, shimmering reflection
ripples = ""
for i, (y, wd) in enumerate([(282,150),(294,112),(307,168),(321,96),(336,132),(352,70),(369,104),(386,52)]):
    ripples += f'<rect class="r" style="animation-delay:-{i*0.7}s" x="{990-wd/2}" y="{y}" width="{wd}" height="{3 if i<4 else 4}" rx="2" fill="#FFB35C" opacity="{0.85-i*0.08:.2f}"/>'
hero = f'''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2A0F14"/><stop offset=".55" stop-color="#8A2E17"/><stop offset="1" stop-color="#E4772B"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6E2A14"/><stop offset="1" stop-color="#150A0C"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FFD58A" stop-opacity=".95"/><stop offset=".35" stop-color="#FF8A3D" stop-opacity=".45"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></radialGradient>
<linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14080A" stop-opacity=".72"/><stop offset=".7" stop-color="#14080A" stop-opacity="0"/></linearGradient>
<clipPath id="c"><rect width="1280" height="400" rx="20"/></clipPath>
</defs>
<style>.r{{animation:s 5s ease-in-out infinite;transform-origin:990px 0}}@keyframes s{{50%{{transform:scaleX(.72)}}}}@media (prefers-reduced-motion:reduce){{.r{{animation:none}}}}</style>
<g clip-path="url(#c)">
<rect width="1280" height="272" fill="url(#sky)"/>
<circle cx="990" cy="212" r="190" fill="url(#glow)"/>
<circle cx="990" cy="212" r="46" fill="#FFF0C9"/>
<rect x="760" y="225" width="460" height="5" rx="3" fill="#B8421D" opacity=".75"/>
<rect x="860" y="241" width="300" height="3" rx="2" fill="#C9521F" opacity=".7"/>
<rect y="272" width="1280" height="128" fill="url(#sea)"/>
<rect y="271" width="1280" height="2" fill="#FFB35C" opacity=".55"/>
{ripples}
<rect width="1280" height="400" fill="url(#shade)"/>
</g>
{T(72,96,"SOFTWARE DEVELOPER",18,"#FFB35C",600,M,'letter-spacing="6"')}
{T(68,188,"M. RomaX",88,"url(#shine)",800,F,'letter-spacing="-2"')}
{T(72,236,"I build products across web, desktop and mobile.",30,"#FFE3C8")}
{T(72,336,"TypeScript   /   Python   /   Flutter   /   React Native   /   PowerShell",18,"#F3C9A6",500,M)}'''

import random
random.seed(7)
sky = "".join(f'<circle class="st" style="animation-delay:-{random.random()*4:.2f}s" cx="{random.randint(20,1260)}" cy="{random.randint(14,120)}" r="{random.choice([1,1.4,2])}" fill="#FFF3DC"/>' for _ in range(46))
sky += '<g class="shoot"><path d="M0 0l90 24" stroke="url(#trail)" stroke-width="3" stroke-linecap="round"/></g>'
birds = "".join(f'<g transform="translate(0 {y}) scale({k})"><g class="fly" style="animation-delay:-{d}s"><path class="flap" d="M-14 0q7-9 14 0q7-9 14 0" fill="none" stroke="#2A0F14" stroke-width="2.6" stroke-linecap="round"/></g></g>' for y,k,d in [(120,1,0),(142,.75,1.3),(104,.6,2.4),(165,.55,9)])
boat = '<g class="boat"><g class="rock"><path d="M-34 0h68l-12 13h-44z" fill="#1A0A0B"/><path d="M-2-3v-44l28 40zM-6-3v-34l-20 31z" fill="#2A0F14"/></g></g>'
css = ('.st{animation:tw 4s ease-in-out infinite}@keyframes tw{50%{opacity:.15}}'
 '.shoot{opacity:0;animation:sh 8s linear infinite}@keyframes sh{0%{opacity:0;transform:translate(380px,10px)}3%{opacity:1}12%{opacity:0;transform:translate(700px,96px)}100%{opacity:0}}'
 '.fly{animation:fl 22s linear infinite}@keyframes fl{from{transform:translateX(-60px)}to{transform:translateX(2300px)}}'
 '.flap{animation:fp .8s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes fp{50%{transform:scaleY(-.35)}}'
 '.boat{animation:sail 40s linear infinite}@keyframes sail{from{transform:translate(-60px,270px)}to{transform:translate(1340px,270px)}}'
 '.rock{animation:rk 3s ease-in-out infinite}@keyframes rk{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}'
 '.sun{animation:br 6s ease-in-out infinite;transform-origin:990px 212px}@keyframes br{50%{transform:scale(1.12)}}')
defs = ('<linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="600" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="#FFF7EE"/><stop offset=".4" stop-color="#FFF7EE"/><stop offset=".5" stop-color="#FFB35C"/><stop offset=".6" stop-color="#FFF7EE"/><stop offset="1" stop-color="#FFF7EE"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1200 0" dur="6s" repeatCount="indefinite"/></linearGradient>'
 '<linearGradient id="trail" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="90" y2="24"><stop offset="0" stop-color="#FFF" stop-opacity="0"/><stop offset="1" stop-color="#FFF"/></linearGradient>')
hero = hero.replace('<defs>', '<defs>' + defs).replace('<style>', '<style>' + css)
hero = hero.replace('<circle cx="990" cy="212" r="190"', sky + '<circle class="sun" cx="990" cy="212" r="190"')
hero = hero.replace('<rect width="1280" height="400" fill="url(#shade)"/>', '<rect width="1280" height="400" fill="url(#shade)"/>' + birds + boat)
hero = hero.replace('.r{{animation:none}}', '*{animation:none!important}').replace('.r{animation:none}', '*{animation:none!important}')
svg("hero.svg", 1280, 400, hero, "M. RomaX, software developer: web, desktop and mobile")

def card(name, w, h, kicker, title, lines, chips, foot, big=False):
    b = f'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B0D10"/><stop offset="1" stop-color="#3A160F"/></linearGradient><linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFD58A"/><stop offset="1" stop-color="#D9481F"/></linearGradient></defs>'
    b += f'<rect x="1" y="1" width="{w-2}" height="{h-2}" rx="18" fill="url(#bg)" stroke="#7A321C" stroke-width="2"/><rect x="40" y="36" width="56" height="5" rx="3" fill="url(#a)"/>'
    b += T(40,76,kicker,17,"#FFB35C",600,M,'letter-spacing="3"') + T(40,128 if big else 122,title,48 if big else 36,"#FFF7EE",750)
    y = 176 if big else 164
    for l in lines:
        b += T(40,y,l,23 if big else 20,"#EBCBB4"); y += 34 if big else 30
    x = 40; cy = h - 96
    for c in chips:
        cw = len(c)*10 + 30
        b += f'<rect x="{x}" y="{cy}" width="{cw}" height="34" rx="17" fill="#FFB35C" fill-opacity=".10" stroke="#FFB35C" stroke-opacity=".4"/>' + T(x+cw/2,cy+23,c,16,"#FFD9B0",500,M,'text-anchor="middle"'); x += cw + 10
    b += T(40,h-28,foot,18,"#FF9A4D",700)
    if big:
        b += '<circle cx="1110" cy="150" r="78" fill="#FF8A3D" opacity=".14"/><circle cx="1110" cy="150" r="48" fill="url(#a)"/>' + ''.join(f'<rect x="{1110-wd/2}" y="{y}" width="{wd}" height="4" rx="2" fill="#FF9A4D" opacity="{o}"/>' for y,wd,o in [(212,150,.7),(226,104,.5),(240,126,.35),(254,64,.25)])
    svg(name, w, h, b, f"{title}: {' '.join(lines)}")

# Featured: open-source DevOps projects by other maintainers (links go to their GitHub repositories)
DEVOPS = [
 ("devops-kubernetes.svg", "ORCHESTRATION  ·  CNCF", "Kubernetes", ["Run and scale containers", "across a whole cluster."], ["Go", "Containers"], "kubernetes/kubernetes  →"),
 ("devops-argo-cd.svg", "GITOPS  ·  CNCF", "Argo CD", ["Declarative continuous delivery:", "Git is the source of truth."], ["Go", "GitOps"], "argoproj/argo-cd  →"),
 ("devops-opentofu.svg", "INFRASTRUCTURE AS CODE", "OpenTofu", ["Describe cloud infrastructure in code,", "community-driven and open."], ["Go", "IaC"], "opentofu/opentofu  →"),
 ("devops-prometheus.svg", "MONITORING  ·  CNCF", "Prometheus", ["Metrics, alerting and a query", "language built for services."], ["Go", "Metrics"], "prometheus/prometheus  →"),
 ("devops-grafana.svg", "OBSERVABILITY", "Grafana", ["Dashboards for metrics, logs", "and traces in one place."], ["TypeScript", "Go"], "grafana/grafana  →"),
 ("devops-ansible.svg", "AUTOMATION", "Ansible", ["Agentless configuration and", "deployment in plain YAML."], ["Python", "YAML"], "ansible/ansible  →"),
]
for d in DEVOPS: card(d[0], 630, 360, d[1], d[2], d[3], d[4], d[5])

# Arcade invitation card with bouncing chess pieces
p = "".join(f'<g transform="translate({x} 150)"><g class="j" style="animation-delay:-{i*.25}s"><text text-anchor="middle" font-size="96" font-family="\'Apple Symbols\',\'Segoe UI Symbol\',\'DejaVu Sans\',serif" fill="{c}">{g}</text></g></g>' for i,(x,g,c) in enumerate([(790,"&#9818;","#FFF0C9"),(880,"&#9819;","#FF8A3D"),(970,"&#9822;","#FFF0C9"),(1060,"&#9820;","#FF8A3D"),(1150,"&#9821;","#FFF0C9")]))
body = '<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#1B0D10"/><stop offset="1" stop-color="#5A2012"/></linearGradient></defs>'
body += '<style>.j{animation:j 1.8s ease-in-out infinite}@keyframes j{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-34px)}}.go{animation:go 1.4s ease-in-out infinite}@keyframes go{50%{transform:translateX(10px)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>'
body += '<rect x="1" y="1" width="1278" height="228" rx="18" fill="url(#g)" stroke="#FF8A3D" stroke-width="2"/>'
body += T(40,58,"404  ·  WHAT YOU WANTED IS NOT HERE?",17,"#FFB35C",600,M,'letter-spacing="3"') + T(40,112,"Play me instead.",46,"#FFF7EE",800)
body += T(40,150,"3D Chess, Ludo, Four in a Row and Reversi. Play by link.",22,"#EBCBB4") + '<g class="go">' + T(40,196,"Enter the Sunset Arcade  →",24,"#FF9A4D",750) + '</g>' + p
svg("arcade.svg",1280,230,body,"Sunset Arcade: play 3D chess, Ludo, Four in a Row and Reversi")

