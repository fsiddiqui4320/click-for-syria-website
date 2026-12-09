#!/usr/bin/env python3
"""Mirror the latest verified pilot release. All validation precedes website edits."""
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
REPO = 'yaseenhalabi/click-for-syria'
VERSION = re.compile(r'\d+\.\d+\.\d+')


def version_tuple(version):
    if not VERSION.fullmatch(version):
        raise ValueError('Expected a three-part numeric release version')
    return tuple(map(int, version.split('.')))


def validate_release(release, data, checksum):
    version = release['tag_name'].removeprefix('v')
    version_tuple(version)
    if release['draft'] or release['prerelease'] or release['tag_name'] != f'v{version}':
        raise ValueError('Only published pilot releases are accepted')
    name = f'click-for-syria-{version}.zip'
    digest = hashlib.sha256(data).hexdigest()
    parts = checksum.strip().split()
    if len(parts) != 2 or parts[0] != digest or Path(parts[1].lstrip('*')).name != name:
        raise ValueError('Release ZIP checksum mismatch')
    asset = next(a for a in release['assets'] if a['name'] == name)
    if asset.get('digest') and asset['digest'] != f'sha256:{digest}':
        raise ValueError('GitHub asset digest mismatch')
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ValueError('Duplicate archive entries')
        metadata = json.loads(archive.read('release.json'))
        if metadata['version'] != version or metadata['source']['repository'].removesuffix('.git') != f'https://github.com/{REPO}':
            raise ValueError('Release source or version mismatch')
        if not re.fullmatch(r'[a-f0-9]{40}', metadata['source']['commit']):
            raise ValueError('Missing source commit')
        files = metadata['files_sha256']
        if set(names) != {'release.json', 'INSTALL.md'} | {'dist/' + name for name in files}:
            raise ValueError('Unexpected archive files')
        for filename, expected in files.items():
            if filename.startswith('/') or '..' in Path(filename).parts:
                raise ValueError('Invalid runtime path')
            if hashlib.sha256(archive.read('dist/' + filename)).hexdigest() != expected:
                raise ValueError('Runtime checksum mismatch')
        manifest = json.loads(archive.read('dist/manifest.json'))
        if manifest['version'] != version:
            raise ValueError('Manifest version mismatch')
        build = json.loads(archive.read('dist/telemetry-build.json'))
        if build != {'mode': 'pilot', 'environment': 'pilot'}:
            raise ValueError('Not a pilot build')
        privacy = archive.read('dist/privacy.html')
        if not privacy.strip():
            raise ValueError('Missing bundled privacy notice')
    return {
        'version': version,
        'download': f'downloads/{name}',
        'sha256': digest,
        'release_url': f'https://github.com/{REPO}/releases/tag/v{version}',
        'source_commit': metadata['source']['commit'],
        'published_at': release['published_at'],
    }, privacy


def render_html(html, version):
    html, labels = re.subn(r'(<span data-extension-version>)[^<]+(</span>)', rf'\g<1>{version}\2', html)
    html, links = re.subn(r'href="downloads/click-for-syria-[0-9.]+\.zip"', f'href="downloads/click-for-syria-{version}.zip"', html)
    if labels != 5 or links != 1:
        raise ValueError('Release markup changed; review version labels and download links')
    pattern = r'(<select id="feedback-version"[^>]*>)(.*?)(</select>)'
    match = re.search(pattern, html, flags=re.S)
    if not match:
        raise ValueError('Missing feedback version selector')
    if f'<option>{version}</option>' not in match[2]:
        options = match[2].replace('<option value="unknown">Not sure</option>', f'<option value="unknown">Not sure</option><option>{version}</option>', 1)
        html = html[:match.start(2)] + options + html[match.end(2):]
    return html


def apply_release(root, info, privacy, data):
    manifest = root / 'extension-release.json'
    if manifest.exists():
        current = json.loads(manifest.read_text())
        if version_tuple(info['version']) < version_tuple(current['version']):
            raise ValueError('Refusing an automatic downgrade')
        if info['version'] == current['version'] and info['sha256'] != current['sha256']:
            raise ValueError('A published version cannot be replaced')
    destination = root / info['download']
    if destination.exists() and destination.read_bytes() != data:
        raise ValueError('Versioned download already exists with different bytes')
    html = render_html((root / 'index.html').read_text(), info['version'])
    catalog = None
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if 'dist/campaigns.json' in archive.namelist() or version_tuple(info['version']) >= (1, 5, 7):
            catalog = archive.read('dist/campaigns.json')
            html = subprocess.run(
                ['node', str(ROOT / 'scripts/sync-campaigns.mjs'), '--stdin'],
                input=json.dumps({'html': html, 'campaigns': json.loads(catalog)}),
                text=True, capture_output=True, check=True,
            ).stdout
    if catalog is not None:
        (root / 'campaigns.json').write_bytes(catalog)
    destination.parent.mkdir(exist_ok=True)
    destination.write_bytes(data)
    destination.with_suffix('.zip.sha256').write_text(f"{info['sha256']}  {destination.name}\n")
    (root / 'assets/click-for-syria-beta.zip').write_bytes(data)
    (root / 'privacy.html').write_bytes(privacy)
    (root / 'index.html').write_text(html)
    manifest.write_text(json.dumps(info, indent=2) + '\n')


def main():
    release = json.loads(subprocess.check_output(['gh', 'api', f'repos/{REPO}/releases/latest'], text=True))
    version = release['tag_name'].removeprefix('v')
    version_tuple(version)
    with tempfile.TemporaryDirectory() as directory:
        name = f'click-for-syria-{version}.zip'
        subprocess.run(['gh', 'release', 'download', release['tag_name'], '--repo', REPO,
                        '--pattern', name, '--pattern', name + '.sha256', '--dir', directory], check=True)
        data = (Path(directory) / name).read_bytes()
        info, privacy = validate_release(release, data, (Path(directory) / (name + '.sha256')).read_text())
        apply_release(ROOT, info, privacy, data)
        print(f"Website synchronized to verified release {version} ({info['sha256']}).")


if __name__ == '__main__':
    main()
