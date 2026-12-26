#!/bin/bash
# diff_listings.sh NL.lst DE.lst : unified diff with addresses at each hunk
diff -d -U2 "$1" "$2" | python3 -I -c '
import sys,re
n=open(sys.argv[1]).read().split(); d=open(sys.argv[2]).read().split()
for l in sys.stdin:
    m=re.match(r"@@ -(\d+)\S* \+(\d+)",l)
    if m: l="@@ NL %s DE %s\n"%(n[int(m[1])-1],d[int(m[2])-1])
    if not l.startswith(("---","+++")): sys.stdout.write(l)' "$1.addr" "$2.addr"
