"""Downloads the newest weekly deck from the Google Drive folder as .pptx into deck/inbox/.

The folder holds one numbered subfolder per week ("18. 26 Nov 2026"); the newest subfolder's Google Slides deck is
exported as PowerPoint. Needs a Google service account that can read the folder:
  secret GOOGLE_SERVICE_ACCOUNT = the account's JSON key; share the Drive folder with the account's email (Viewer).

  python3 deck/fetch_drive.py <folder-id> deck/inbox
"""
import json, os, re, sys, urllib.parse, urllib.request
from google.oauth2 import service_account
from google.auth.transport.requests import Request

API = 'https://www.googleapis.com/drive/v3/files'
COMMON = {'supportsAllDrives': 'true', 'includeItemsFromAllDrives': 'true'}


def get(token, url, params):
    req = urllib.request.Request(url + '?' + urllib.parse.urlencode({**COMMON, **params}), headers={'Authorization': f'Bearer {token}'})
    with urllib.request.urlopen(req) as r: return r.read()


def main(folder, outdir):
    info = json.loads(os.environ['GOOGLE_SERVICE_ACCOUNT'])
    creds = service_account.Credentials.from_service_account_info(info, scopes=['https://www.googleapis.com/auth/drive.readonly'])
    creds.refresh(Request()); tok = creds.token
    q = f"'{folder}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    folders = json.loads(get(tok, API, {'q': q, 'orderBy': 'createdTime desc', 'pageSize': '5', 'fields': 'files(id,name)'}))['files']
    if not folders: sys.exit('No weekly folders found (is the folder shared with the service account?)')
    week = folders[0]
    q = f"'{week['id']}' in parents and mimeType = 'application/vnd.google-apps.presentation' and trashed = false"
    decks = json.loads(get(tok, API, {'q': q, 'orderBy': 'modifiedTime desc', 'fields': 'files(id,name)'}))['files']
    if not decks: sys.exit(f'No Google Slides deck in "{week["name"]}"')
    deck = decks[0]
    data = get(tok, f'{API}/{deck["id"]}/export', {'mimeType': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'})
    name = re.sub(r'[^\w.-]+', '_', deck['name']) + '.pptx'
    os.makedirs(outdir, exist_ok=True)
    open(os.path.join(outdir, name), 'wb').write(data)
    print(f'{week["name"]} / {deck["name"]} -> {outdir}/{name}')


if __name__ == '__main__':
    main(*sys.argv[1:3])
