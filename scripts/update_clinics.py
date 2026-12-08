"""Download public US government data for the free-testing finder.

Sources (public domain, US government):
- HRSA: Health Center Service Delivery and Look-Alike Sites (data.hrsa.gov)
- US Census Bureau: ZIP Code Tabulation Area gazetteer (ZIP centroids)

Usage:
  python3 scripts/update_clinics.py inspect   # print columns and value counts
  python3 scripts/update_clinics.py build     # write public/data/zip and public/data/clinics

Output (small static files, so a visitor's browser downloads only its own region):
  public/data/zip/<first 2 digits>.json   {"10458": [lat, lon], ...}
  public/data/clinics/<lat>_<lon>.json    1x1 degree tiles: [[name, address, city, state, zip, phone, lat, lon], ...]
  public/data/clinics/meta.json           source date, counts and the list of tiles
"""
import csv, io, json, math, os, shutil, sys, zipfile, urllib.request, collections, datetime

HRSA_URL = 'https://data.hrsa.gov/DataDownload/DD_Files/Health_Center_Service_Delivery_and_LookAlike_Sites.csv'
ZCTA_URL = 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_zcta_national.zip'
UA = {'User-Agent': 'Mozilla/5.0 (compatible; clearstdanswers-data-update)'}

def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return r.read()

def hrsa_rows():
    raw = fetch(HRSA_URL).decode('utf-8-sig', errors='replace')
    return list(csv.DictReader(io.StringIO(raw)))

def zcta_rows():
    z = zipfile.ZipFile(io.BytesIO(fetch(ZCTA_URL)))
    name = [n for n in z.namelist() if n.endswith('.txt')][0]
    text = z.read(name).decode('utf-8', errors='replace')
    return list(csv.DictReader(io.StringIO(text), delimiter='\t'))

def inspect():
    rows = hrsa_rows()
    print('HRSA rows:', len(rows))
    print('HRSA columns:', list(rows[0].keys()))
    for col in rows[0].keys():
        vals = collections.Counter(r[col] for r in rows)
        if len(vals) <= 40:
            print(f'\n== {col}:', vals.most_common(40))
    print('\nSample row:', rows[0])
    z = zcta_rows()
    print('\nZCTA rows:', len(z), 'columns:', [c.strip() for c in z[0].keys()])
    print('Sample:', {k.strip(): v for k, v in z[0].items()})

# Sites people can walk into. School-based sites mostly serve their students, mobile vans
# have no fixed address, and domestic violence shelter locations must stay confidential.
KEEP_SETTINGS = {'Freestanding', 'Co-located with Hospital', 'Co-located with another organization'}

def clean(v):
    return ' '.join((v or '').split())

def build(out='public/data'):
    rows = hrsa_rows()
    seen, clinics = set(), []
    for r in rows:
        if r['Site Status Description'] != 'Active': continue
        if r['Health Center Location Type Description'] != 'Permanent': continue
        if r['Health Center Service Delivery Site Location Setting Description'] not in KEEP_SETTINGS: continue
        try:
            lon = float(r['Geocoding Artifact Address Primary X Coordinate'])
            lat = float(r['Geocoding Artifact Address Primary Y Coordinate'])
        except ValueError:
            continue
        if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0): continue
        name, addr = clean(r['Site Name']), clean(r['Site Address'])
        key = (name.lower(), addr.lower())
        if not name or not addr or key in seen: continue
        seen.add(key)
        clinics.append([name, addr, clean(r['Site City']), clean(r['Site State Abbreviation']),
                        clean(r['Site Postal Code'])[:5], clean(r['Site Telephone Number']), round(lat, 5), round(lon, 5)])
    zips = {}
    for z in zcta_rows():
        z = {k.strip(): (v or '').strip() for k, v in z.items()}
        try:
            zips[z['GEOID']] = [round(float(z['INTPTLAT']), 4), round(float(z['INTPTLONG']), 4)]
        except (KeyError, ValueError):
            continue
    if len(clinics) < 5000 or len(zips) < 30000:
        sys.exit(f'Too little data ({len(clinics)} clinics, {len(zips)} ZIPs): not overwriting.')
    for sub in ('zip', 'clinics'):
        shutil.rmtree(os.path.join(out, sub), ignore_errors=True)
        os.makedirs(os.path.join(out, sub))
    by_prefix = collections.defaultdict(dict)
    for z, ll in sorted(zips.items()):
        by_prefix[z[:2]][z] = ll
    for pre, d in by_prefix.items():
        with open(os.path.join(out, 'zip', f'{pre}.json'), 'w') as f:
            json.dump(d, f, separators=(',', ':'))
    tiles = collections.defaultdict(list)
    for c in sorted(clinics):
        tiles[f'{math.floor(c[6])}_{math.floor(c[7])}'].append(c)
    for t, lst in tiles.items():
        with open(os.path.join(out, 'clinics', f'{t}.json'), 'w') as f:
            json.dump(lst, f, separators=(',', ':'))
    meta = {'updated': datetime.date.today().isoformat(), 'clinics': len(clinics), 'zips': len(zips),
            'tiles': sorted(tiles), 'source': 'HRSA Health Center Service Delivery Sites; US Census Bureau ZCTA Gazetteer 2024'}
    with open(os.path.join(out, 'clinics', 'meta.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    print(f'{len(clinics)} clinics in {len(tiles)} tiles, {len(zips)} ZIP codes in {len(by_prefix)} files')

if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'build'
    inspect() if mode == 'inspect' else build()
