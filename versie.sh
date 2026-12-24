#!/bin/sh
# Zet een versienummer achter elk scriptadres, zodat browsers na een update nooit oude en nieuwe bestanden mengen.
v=${1:-$(date -u +%y%m%d%H%M)}
sed -i -E "s#(from |import\(|import )'(\./[A-Za-z0-9_-]+\.js)(\?v=[0-9]+)?'#\1'\2?v=$v'#g" js/*.js
sed -i -E "s#((\./)?js/[A-Za-z0-9_-]+\.js)(\?v=[0-9]+)?#\1?v=$v#g" index.html
sed -i -E "s#(omroep-\\$\{w\}\.mp3)(\?v=[0-9]+)?#\1?v=$v#" js/audio.js
