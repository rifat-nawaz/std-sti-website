"""Download public US government data for the free-testing finder.

Sources (public domain, US government):
- HRSA: Health Center Service Delivery and Look-Alike Sites (data.hrsa.gov)
- US Census Bureau: ZIP Code Tabulation Area gazetteer (ZIP centroids)

Usage: python3 scripts/update_clinics.py inspect   # print columns and value counts
"""
import csv, io, sys, zipfile, urllib.request, collections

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

if __name__ == '__main__':
    if sys.argv[1:] == ['inspect']:
        inspect()
