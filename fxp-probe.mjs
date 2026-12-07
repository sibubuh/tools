import { XMLParser } from 'fast-xml-parser'
const p = new XMLParser({ ignoreAttributes: true, parseTagValue: false, processEntities: true })
const xxe = `<?xml version="1.0"?><!DOCTYPE r [<!ENTITY xxe SYSTEM "file:///etc/hosts">]><r><t>&xxe;</t></r>`
const laughs = `<?xml version="1.0"?><!DOCTYPE r [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;"><!ENTITY c "&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;">]><r><t>&c;</t></r>`
const dbl = `<r><t>&amp;lt;p&amp;gt;</t><u>&lt;p&gt;&amp;amp;</u><v><![CDATA[<p>x &amp; y</p>]]></v></r>`
for (const x of [xxe, laughs, dbl]) {
    try {
        console.log(JSON.stringify(p.parse(x)).slice(0, 300))
    } catch (e) {
        console.log('ERR', e.message)
    }
}
