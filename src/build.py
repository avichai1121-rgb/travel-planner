# Inlines Leaflet into app.html -> index.html (single offline file)
import sys,os
here=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(here,'app.html')).read()
css=open(os.path.join(here,'leaflet.css')).read(); js=open(os.path.join(here,'leaflet.js')).read()
s=s.replace('<!--LEAFLET_CSS-->','<style>/* Leaflet 1.9.4, BSD-2-Clause */\n'+css+'\n</style>')
s=s.replace('<!--LEAFLET_JS-->','<script>/* Leaflet 1.9.4, BSD-2-Clause, (c) Volodymyr Agafonkin */\n'+js+'\n</script>')
open(os.path.join(here,'..','index.html'),'w').write(s)
print('built',len(s))
