import { serve } from './stdio'
import { tools } from './tools'

// Mirrors package.json's version. Reading the file at runtime would mean resolving a path relative
// to the built bundle, for one string a client only ever displays; bump this at release time.
const SERVER_VERSION = '0.1.0'

serve(tools(), { name: 'sibubuh-tools', version: SERVER_VERSION }, process.stdin, process.stdout)
